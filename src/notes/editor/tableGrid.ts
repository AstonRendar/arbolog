import { redo, undo } from "@codemirror/commands";
import { openUrl } from "@tauri-apps/plugin-opener";
import {
  Annotation,
  EditorSelection,
  EditorState,
  Facet,
  Prec,
  StateField,
  Transaction,
  type Extension,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  keymap,
  WidgetType,
  type DecorationSet,
  type KeyBinding,
  type ViewUpdate,
} from "@codemirror/view";
import { iconMarkup } from "../../shared/ui/icons";
import { imageEmbedsIn } from "../images/imageFiles";
import type { LinkTarget } from "../ui/followLink";
import { pastedCells, spreadsheetCells } from "./clipboardCells";
import { imageUrlsOf } from "./imageWidgets";
import { renderCell } from "./renderMarkdown";
import { shownTables, tablesShown } from "./shownTables";
import {
  cellSource,
  cellText,
  fillFrom,
  insertColumn,
  insertRow,
  moveColumnTo,
  moveRowTo,
  sourceOffset,
  stepCell,
  writeCell,
  type Cell,
  type Table,
  type TableEdit,
} from "./tableModel";
import { tableTheme } from "./tableTheme";
import {
  applyEdit,
  insertCells,
  leaveTable,
  placeIn,
  positionOf,
  type LocatedTable,
  type TablePlace,
} from "./tables";

export type TablePart = "cell" | "row" | "column";

export type TableHandlers = {
  /** What the editor of a cell shares with the one of the note. */
  writing: Extension;
  follow: (target: string, where: LinkTarget) => void;
  searchTag: (tag: string) => void;
  /** The note of the link under the pointer, held with the modifier. */
  preview: (target: string | null, x: number, y: number) => void;
  menu: (x: number, y: number, part: TablePart) => void;
  attach: (files: File[]) => void;
};

type Images = Record<string, string | null>;
type Axis = "row" | "column";
type Painted = { box: HTMLElement; content: HTMLElement; source?: string };

const DRAG_THRESHOLD_PX = 4;
const ROW_HEIGHT_PX = 38;
/** The characters of a line that a column always has room for, before the table scrolls sideways. */
const MIN_LINE_LENGTH = 22;

const fromNote = Annotation.define<boolean>();
const grids = new WeakMap<HTMLElement, TableGrid>();
const activeGrids = new WeakMap<EditorView, TableGrid>();

const handlersOf = Facet.define<TableHandlers, TableHandlers | null>({
  combine: ([handlers]) => handlers ?? null,
});

/** Tables shown as a grid whose cells are written in place; the note keeps their Markdown. */
export function tableGrids(handlers: TableHandlers): Extension {
  return [
    handlersOf.of(handlers),
    shownTables,
    gridDecorations,
    Prec.high(keymap.of(ENTRANCES)),
    EditorView.domEventHandlers({
      paste: (event, view) =>
        event.clipboardData !== null &&
        pasteCells(view, event.clipboardData) &&
        prevented(event),
    }),
    EditorState.transactionFilter.of(keepTextApart),
    EditorView.updateListener.of(followCursor),
    tableTheme,
  ];
}

/** The editor of the cell being written, if any. */
export function cellEditorOf(view: EditorView): EditorView | null {
  return activeGrids.get(view)?.editor ?? null;
}

/** Goes to the cell an element is in, unless it is already there. */
export function enterCellOf(view: EditorView, element: Element): boolean {
  const dom = element.closest<HTMLElement>(".cm-table");
  const grid = dom && view.dom.contains(dom) ? grids.get(dom) : undefined;
  const cell = grid?.cellOf(element);
  if (!grid || !cell) {
    return false;
  }
  grid.enter(cell);
  return true;
}

/** Pastes copied cells: over the ones of the table being written or as a new table. */
export function pasteCells(
  view: EditorView,
  clipboard: Pick<DataTransfer, "getData">,
): boolean {
  const grid = activeGrids.get(view);
  if (grid) {
    const cells = pastedCells(clipboard);
    return cells !== null && grid.edit(fillFrom(cells), "input.paste");
  }
  const cells = spreadsheetCells(clipboard);
  if (!cells) {
    return false;
  }
  view.dispatch(view.state.replaceSelection(""));
  return insertCells(view, cells);
}

class TableWidget extends WidgetType {
  constructor(
    readonly table: Table,
    readonly source: string,
    readonly images: Images,
  ) {
    super();
  }

  get estimatedHeight(): number {
    return this.table.rows.length * ROW_HEIGHT_PX;
  }

  eq(other: TableWidget): boolean {
    return (
      other.source === this.source &&
      JSON.stringify(other.images) === JSON.stringify(this.images)
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const grid = new TableGrid(view, this.table, this.images);
    grids.set(grid.dom, grid);
    return grid.dom;
  }

  updateDOM(dom: HTMLElement): boolean {
    const grid = grids.get(dom);
    grid?.show(this.table, this.images);
    return grid !== undefined;
  }

  ignoreEvent(event: Event): boolean {
    return event.type !== "contextmenu";
  }

  destroy(dom: HTMLElement) {
    grids.get(dom)?.close();
  }
}

class TableGrid {
  readonly dom = element("div", "cm-table");
  private readonly rows = document.createElement("table");
  private painted: Painted[][] = [];
  private active: { cell: Cell; editor: EditorView } | null = null;
  private dragged = false;
  private focusLost = false;

  constructor(
    private readonly view: EditorView,
    private table: Table,
    private images: Images,
  ) {
    const frame = element("div", "cm-table-frame");
    this.dom.append(frame);
    frame.append(
      this.rows,
      this.edge("Add column", "cm-table-add-column", (last) => ({
        cell: { row: this.active?.cell.row ?? 0, column: last.column },
        edit: insertColumn(1),
      })),
      this.edge("Add row", "cm-table-add-row", (last) => ({
        cell: { row: last.row, column: 0 },
        edit: insertRow(1),
      })),
    );
    this.dom.addEventListener("mousedown", (event) => this.press(event));
    this.dom.addEventListener("click", (event) => {
      if ((event.target as Element).closest("a")) {
        event.preventDefault();
      }
    });
    this.dom.addEventListener("mousemove", (event) => this.hover(event));
    this.dom.addEventListener("mouseleave", () =>
      this.handlers()?.preview(null, 0, 0),
    );
    this.dom.addEventListener("dragover", (event) => {
      if (event.dataTransfer?.types.includes("Files")) {
        event.preventDefault();
      }
    });
    this.dom.addEventListener("drop", (event) => this.drop(event), true);
    this.build();
  }

  get editor(): EditorView | null {
    return this.active?.editor ?? null;
  }

  get hasFocus(): boolean {
    return this.focusLost || (this.active?.editor.hasFocus ?? false);
  }

  show(table: Table, images: Images) {
    const sameShape =
      table.rows.length === this.table.rows.length &&
      table.aligns.length === this.table.aligns.length;
    const sameImages = JSON.stringify(images) === JSON.stringify(this.images);
    this.table = table;
    this.images = images;
    if (sameShape && sameImages) {
      this.paint();
    } else {
      this.focusLost = this.hasFocus;
      this.close();
      this.build();
    }
  }

  cellOf(target: Element): Cell | null {
    const box = target.closest("th, td");
    const row = this.painted.findIndex((cells) =>
      cells.some((cell) => cell.box === box),
    );
    const column =
      this.painted[row]?.findIndex((cell) => cell.box === box) ?? -1;
    return row < 0 ? null : { row, column };
  }

  /** Moves the cursor of the note to a cell, which opens its editor. */
  enter(cell: Cell, end = true) {
    const located = this.locate();
    if (!located || (this.active && sameCell(this.active.cell, cell))) {
      this.active?.editor.focus();
      return;
    }
    this.takeFocus();
    this.view.dispatch({
      selection: {
        anchor: positionOf(
          this.view.state.doc,
          located,
          cell,
          end ? this.sourceOf(cell).length : 0,
        ),
      },
    });
  }

  /** Opens the editor of a cell at a place of its source, or keeps the one that is open. */
  open({ cell, offset }: TablePlace, focus: boolean) {
    if (!this.active || !sameCell(this.active.cell, cell)) {
      this.close();
      this.active = { cell, editor: this.createEditor(cell) };
      activeGrids.set(this.view, this);
      this.paint();
    }
    this.focusLost = false;
    const { editor } = this.active;
    const source = this.sourceOf(cell);
    const text = editor.state.doc.toString();
    if (cellSource(text) !== source) {
      editor.dispatch({
        changes: { from: 0, to: text.length, insert: cellText(source) },
        annotations: fromNote.of(true),
      });
    }
    const { head } = editor.state.selection.main;
    if (sourceOffset(editor.state.doc.toString(), head) !== offset) {
      editor.dispatch({
        selection: { anchor: cellText(source.slice(0, offset)).length },
        annotations: fromNote.of(true),
      });
    }
    if (focus && !editor.hasFocus) {
      editor.focus();
      this.painted[cell.row]?.[cell.column]?.box.scrollIntoView({
        block: "nearest",
        inline: "nearest",
      });
    }
    this.view.requestMeasure();
  }

  close() {
    if (this.active) {
      const { editor } = this.active;
      this.active = null;
      editor.destroy();
      this.paint();
    }
    if (activeGrids.get(this.view) === this) {
      activeGrids.delete(this.view);
    }
  }

  private build() {
    this.painted = this.table.rows.map((row, y) =>
      row.map((_, x) => {
        const box = document.createElement(y === 0 ? "th" : "td");
        const content = element("div", "cm-table-cell");
        box.append(content);
        if (x === 0) {
          box.append(this.handle("row", y));
        }
        if (y === 0) {
          box.append(this.handle("column", x));
        }
        return { box, content };
      }),
    );
    this.rows.replaceChildren(
      ...this.painted.map((cells) => {
        const row = document.createElement("tr");
        row.append(...cells.map(({ box }) => box));
        return row;
      }),
    );
    this.paint();
  }

  private paint() {
    this.painted.forEach((cells, row) =>
      cells.forEach((painted, column) => {
        const { box, content } = painted;
        const cell = this.active?.cell;
        const align = this.table.aligns[column] ?? "none";
        const source = this.sourceOf({ row, column });
        box.style.textAlign = align === "none" ? "" : align;
        box.style.minWidth = `max(72px, ${Math.min(source.length, MIN_LINE_LENGTH)}ch + 22px)`;
        box.toggleAttribute("data-row", cell?.row === row);
        box.toggleAttribute("data-column", cell?.column === column);
        if (this.active && sameCell(this.active.cell, { row, column })) {
          if (!content.contains(this.active.editor.dom)) {
            content.replaceChildren(this.active.editor.dom);
          }
          painted.source = undefined;
          return;
        }
        if (painted.source !== source) {
          painted.source = source;
          content.innerHTML = renderCell(source, this.images);
        }
      }),
    );
  }

  private createEditor(cell: Cell): EditorView {
    const { writing } = this.handlers() ?? {};
    return new EditorView({
      state: EditorState.create({
        doc: cellText(this.sourceOf(cell)),
        extensions: [
          EditorView.editorAttributes.of({ class: "cm-cell-editor" }),
          EditorView.lineWrapping,
          Prec.high(keymap.of(this.keys())),
          EditorView.domEventHandlers({ paste: (event) => this.paste(event) }),
          EditorView.updateListener.of((update) => this.write(update)),
          writing ?? [],
        ],
      }),
    });
  }

  /** Takes to the note what is written in the cell, and where. */
  private write(update: ViewUpdate) {
    const { transactions, state, docChanged, selectionSet } = update;
    if (
      !(docChanged || selectionSet) ||
      transactions.some((transaction) => transaction.annotation(fromNote))
    ) {
      return;
    }
    const event = transactions
      .find((transaction) => transaction.docChanged)
      ?.annotation(Transaction.userEvent);
    this.edit(
      writeCell(state.doc.toString(), state.selection.main.head),
      event,
    );
  }

  edit(edit: TableEdit, event?: string, cell = this.active?.cell) {
    const located = this.locate();
    if (located && cell) {
      applyEdit(this.view, { located, cell }, edit, event);
    }
    return true;
  }

  private paste(event: ClipboardEvent): boolean {
    const { clipboardData } = event;
    if (!clipboardData) {
      return false;
    }
    if (pasteCells(this.view, clipboardData)) {
      return prevented(event);
    }
    const files = [...clipboardData.files];
    if (files.length > 0) {
      this.handlers()?.attach(files);
      return prevented(event);
    }
    return false;
  }

  private drop(event: DragEvent) {
    const files = [...(event.dataTransfer?.files ?? [])];
    const cell = this.cellOf(event.target as Element);
    if (files.length > 0) {
      event.preventDefault();
      event.stopPropagation();
      if (cell) {
        this.enter(cell);
        this.handlers()?.attach(files);
      }
    }
  }

  private keys(): KeyBinding[] {
    const history = (command: typeof undo) => () => {
      command(this.view);
      return true;
    };
    return [
      { key: "Tab", run: () => this.step(1), shift: () => this.step(-1) },
      {
        key: "Enter",
        run: () => this.goBelow(),
        shift: (editor) => {
          editor.dispatch(editor.state.replaceSelection("\n"), {
            userEvent: "input",
          });
          return true;
        },
      },
      { key: "Escape", run: () => this.leave(1) },
      { key: "ArrowUp", run: (editor) => this.crossLine(editor, -1) },
      { key: "ArrowDown", run: (editor) => this.crossLine(editor, 1) },
      { key: "ArrowLeft", run: (editor) => this.crossCell(editor, -1) },
      { key: "ArrowRight", run: (editor) => this.crossCell(editor, 1) },
      { key: "Mod-z", run: history(undo), shift: history(redo) },
      { key: "Mod-y", run: history(redo) },
    ];
  }

  private step(step: 1 | -1): boolean {
    return this.edit((table, cell) => {
      const next = stepCell(step)(table, cell);
      return next && { ...next, offset: Infinity };
    });
  }

  private goBelow(): boolean {
    return this.edit((table, { row, column }) => {
      const cell = { row: row + 1, column };
      return cell.row < table.rows.length
        ? { table, cell, offset: Infinity }
        : insertRow(1)(table, { row, column });
    });
  }

  private crossLine(editor: EditorView, step: 1 | -1): boolean {
    const { main } = editor.state.selection;
    const limit = step < 0 ? 0 : editor.state.doc.length;
    if (!main.empty || !sameVisualLine(editor, main.head, limit)) {
      return false;
    }
    const { row = 0, column = 0 } = this.active?.cell ?? {};
    return this.table.rows[row + step]
      ? this.goTo({ row: row + step, column })
      : this.leave(step);
  }

  private crossCell(editor: EditorView, step: 1 | -1): boolean {
    const { main } = editor.state.selection;
    const limit = step < 0 ? 0 : editor.state.doc.length;
    if (!main.empty || main.head !== limit) {
      return false;
    }
    const { row = 0, column = 0 } = this.active?.cell ?? {};
    const columns = this.table.aligns.length;
    const index = row * columns + column + step;
    return index < 0 || index >= this.table.rows.length * columns
      ? this.leave(step)
      : this.goTo(
          { row: Math.floor(index / columns), column: index % columns },
          step < 0,
        );
  }

  private goTo(cell: Cell, end = true): boolean {
    this.enter(cell, end);
    return true;
  }

  private leave(step: 1 | -1): boolean {
    this.view.focus();
    return leaveTable(this.view, step);
  }

  private press(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (this.active?.editor.dom.contains(target)) {
      return;
    }
    const cell = this.cellOf(target);
    if (event.button !== 0 || !cell || target.closest("button, audio, video")) {
      return;
    }
    event.preventDefault();
    if ((event.metaKey || event.ctrlKey) && this.follow(event, target)) {
      return;
    }
    this.enter(cell);
    const editor = this.active?.editor;
    const at = editor?.posAtCoords({ x: event.clientX, y: event.clientY });
    if (editor && typeof at === "number") {
      editor.dispatch({ selection: EditorSelection.cursor(at) });
    }
  }

  private follow(event: MouseEvent, element: HTMLElement): boolean {
    const link = element.closest("a");
    const { target, subpath } = link?.dataset ?? {};
    const tag = element.closest<HTMLElement>("[data-tag]")?.dataset.tag;
    if (target) {
      this.handlers()?.follow(
        subpath ? `${target}#${subpath}` : target,
        event.altKey ? "split" : event.shiftKey ? "tab" : "here",
      );
    } else if (tag) {
      this.handlers()?.searchTag(tag);
    } else if (link && /^https?:/.test(link.href)) {
      void openUrl(link.href);
    } else {
      return false;
    }
    return true;
  }

  private hover(event: MouseEvent) {
    const link = (event.target as Element).closest<HTMLElement>(
      "a[data-target]",
    );
    const held = event.metaKey || event.ctrlKey;
    if (held || !link) {
      this.handlers()?.preview(
        link?.dataset.target ?? null,
        event.clientX,
        event.clientY,
      );
    }
  }

  private edge(
    label: string,
    className: string,
    change: (last: Cell) => { cell: Cell; edit: TableEdit },
  ): HTMLElement {
    const button = this.button(label, className);
    button.innerHTML = iconMarkup("plus");
    button.addEventListener("click", () => {
      this.takeFocus();
      const { cell, edit } = change({
        row: this.table.rows.length - 1,
        column: this.table.aligns.length - 1,
      });
      this.edit(edit, "input", cell);
    });
    return button;
  }

  private handle(axis: Axis, index: number): HTMLElement {
    const label = axis === "row" ? "Row options" : "Column options";
    const button = this.button(label, `cm-table-${axis}-handle`);
    button.addEventListener("pointerdown", (event) =>
      this.drag(event, axis, index),
    );
    button.addEventListener("click", () => {
      if (!this.dragged) {
        this.openMenu(button, axis, index);
      }
    });
    return button;
  }

  private button(label: string, className: string): HTMLElement {
    const button = document.createElement("button");
    button.type = "button";
    button.tabIndex = -1;
    button.className = className;
    button.title = this.view.state.phrase(label);
    button.setAttribute("aria-label", button.title);
    button.addEventListener("mousedown", (event) => event.preventDefault());
    return button;
  }

  private openMenu(handle: HTMLElement, axis: Axis, index: number) {
    const { right, bottom } = handle.getBoundingClientRect();
    this.enter(this.cellAlong(axis, index));
    this.handlers()?.menu(right, bottom, axis);
  }

  /** Moves a row or a column to where its handle is dropped. */
  private drag(start: PointerEvent, axis: Axis, index: number) {
    if (start.button !== 0) {
      return;
    }
    start.preventDefault();
    this.dragged = false;
    const placeOf = (event: MouseEvent) =>
      axis === "row" ? event.clientY : event.clientX;
    let target: number | null = null;
    const move = (event: PointerEvent) => {
      const distance = Math.abs(placeOf(event) - placeOf(start));
      if (target !== null || distance >= DRAG_THRESHOLD_PX) {
        target = this.indexAt(axis, placeOf(event));
        this.markDrop(axis, index, target);
      }
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", stop);
      this.markDrop(axis, index, null);
    };
    const drop = () => {
      stop();
      this.dragged = target !== null;
      if (target !== null && target !== index) {
        this.takeFocus();
        const edit = axis === "row" ? moveRowTo(target) : moveColumnTo(target);
        this.edit(edit, "move", this.cellAlong(axis, index));
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", stop);
  }

  private cellAlong(axis: Axis, index: number): Cell {
    const { row = 0, column = 0 } = this.active?.cell ?? {};
    return axis === "row" ? { row: index, column } : { row, column: index };
  }

  private indexAt(axis: Axis, place: number): number {
    const line =
      axis === "row"
        ? this.painted.map(([first]) => first)
        : (this.painted[0] ?? []);
    const passed = line.filter((cell) => {
      const rect = cell?.box.getBoundingClientRect();
      return rect && (axis === "row" ? rect.top : rect.left) <= place;
    });
    return Math.max(0, passed.length - 1);
  }

  private markDrop(axis: Axis, from: number, target: number | null) {
    this.painted.forEach((cells, row) =>
      cells.forEach(({ box }, column) => {
        const index = axis === "row" ? row : column;
        delete box.dataset.drop;
        box.toggleAttribute("data-dragged", target !== null && index === from);
        if (index === target && target !== from) {
          const side = target > from ? "after" : "before";
          box.dataset.drop = `${axis}-${side}`;
        }
      }),
    );
  }

  private takeFocus() {
    if (!this.hasFocus) {
      this.view.focus();
    }
  }

  private sourceOf({ row, column }: Cell): string {
    return this.table.rows[row]?.[column] ?? "";
  }

  private locate(): LocatedTable | null {
    const from = this.view.posAtDOM(this.dom);
    return (
      tablesShown(this.view.state).find((table) => table.from === from) ?? null
    );
  }

  private handlers(): TableHandlers | null {
    return this.view.state.facet(handlersOf);
  }
}

const gridDecorations = StateField.define<DecorationSet>({
  create: decorate,
  update: (decorations, { startState, state }) =>
    startState.field(shownTables, false) !== state.field(shownTables) ||
    imageUrlsOf(startState) !== imageUrlsOf(state)
      ? decorate(state)
      : decorations,
  provide: (field) => EditorView.decorations.from(field),
});

function decorate(state: EditorState): DecorationSet {
  const urls = imageUrlsOf(state);
  return Decoration.set(
    tablesShown(state).map(({ from, to, table }) => {
      const source = state.sliceDoc(from, to);
      const targets = imageEmbedsIn(source).map((embed) => embed.target);
      const images = Object.fromEntries(
        targets.map((target) => [target, urls[target] ?? null]),
      );
      return Decoration.replace({
        widget: new TableWidget(table, source, images),
        block: true,
      }).range(from, to);
    }),
  );
}

/** Markdown reads text right below a table as one more row, so it is left a line apart. */
function keepTextApart(transaction: Transaction) {
  const { startState, newDoc, changes } = transaction;
  const { main } = startState.selection;
  const line = startState.doc.lineAt(main.head);
  if (
    !transaction.isUserEvent("input") ||
    !transaction.docChanged ||
    line.text.trim() !== "" ||
    !tablesShown(startState).some(({ to }) => to === line.from - 1)
  ) {
    return transaction;
  }
  const at = changes.mapPos(line.from, -1);
  const written = newDoc.lineAt(at).text.trimStart();
  return written === "" || written.startsWith("|")
    ? transaction
    : [transaction, { changes: { from: at, insert: "\n" }, sequential: true }];
}

/** The cell the cursor of the note is in is the one being written. */
function followCursor({ view, state }: ViewUpdate) {
  const active = activeGrids.get(view);
  const { main } = state.selection;
  const place = main.empty
    ? placeIn(state.doc, tablesShown(state), main.head)
    : null;
  const grid = place && gridAt(view, place.located.from);
  const focused = active?.hasFocus ?? false;
  if (active && active !== grid) {
    active.close();
  }
  if (place && grid && (active || view.hasFocus || grid.hasFocus)) {
    grid.open(place, focused || grid.hasFocus || view.hasFocus);
  } else if (active) {
    active.close();
    if (focused) {
      view.focus();
    }
  }
}

function gridAt(view: EditorView, from: number): TableGrid | null {
  const dom = [
    ...view.contentDOM.querySelectorAll<HTMLElement>(".cm-table"),
  ].find((table) => view.posAtDOM(table) === from);
  return (dom && grids.get(dom)) ?? null;
}

const ENTRANCES: KeyBinding[] = [
  { key: "ArrowDown", run: (view) => enterFrom(view, 1, "line") },
  { key: "ArrowUp", run: (view) => enterFrom(view, -1, "line") },
  { key: "ArrowRight", run: (view) => enterFrom(view, 1, "character") },
  { key: "ArrowLeft", run: (view) => enterFrom(view, -1, "character") },
  { key: "Delete", run: (view) => enterFrom(view, 1, "text") },
  { key: "Backspace", run: (view) => enterFrom(view, -1, "text") },
];

/** Goes into the table next to the line of the cursor instead of over it or joining both. */
function enterFrom(
  view: EditorView,
  step: 1 | -1,
  by: "line" | "character" | "text",
): boolean {
  const { doc, selection } = view.state;
  const { main } = selection;
  const line = doc.lineAt(main.head);
  const limit = step > 0 ? line.to : line.from;
  const table = tablesShown(view.state).find(({ from, to }) =>
    step > 0 ? from === line.to + 1 : to === line.from - 1,
  );
  const leaves =
    by === "line"
      ? sameVisualLine(view, main.head, limit)
      : main.head === limit && (by === "character" || line.text.trim() !== "");
  if (!table || !main.empty || !leaves) {
    return false;
  }
  const { rows, aligns } = table.table;
  const row = step > 0 ? 0 : rows.length - 1;
  const column = step > 0 || by === "line" ? 0 : aligns.length - 1;
  view.dispatch({
    selection: {
      anchor: positionOf(doc, table, { row, column }, step > 0 ? 0 : Infinity),
    },
  });
  return true;
}

function prevented(event: Event): true {
  event.preventDefault();
  return true;
}

function sameVisualLine(view: EditorView, a: number, b: number): boolean {
  const [first, second] = [view.coordsAtPos(a), view.coordsAtPos(b)];
  return (
    !first ||
    !second ||
    (first.top < second.bottom && second.top < first.bottom)
  );
}

function sameCell(a: Cell, b: Cell): boolean {
  return a.row === b.row && a.column === b.column;
}

function element(tag: string, className: string): HTMLElement {
  const created = document.createElement(tag);
  created.className = className;
  return created;
}
