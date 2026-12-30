import { Text } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import {
  cellSource,
  cellSpans,
  formatTable,
  parseTable,
  stepCell,
  type Cell,
  type Table,
  type TableEdit,
} from "./tableModel";

export type LocatedTable = {
  from: number;
  to: number;
  indent: string;
  table: Table;
};

/** A cell of a table of the note, and a place in its source. */
export type TablePlace = { located: LocatedTable; cell: Cell; offset: number };

const FENCE = /^\s*(`{3,}|~{3,})(.*)$/;
const DELIMITER_ROW = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
const OTHER_BLOCK = /^\s*(?:>|#{1,6}\s|(?:[-*+]|\d+[.)])\s)/;

/** The tables of a note, leaving out the ones in code and in quotes. */
export function tablesIn(doc: Text): LocatedTable[] {
  const lines = doc.toString().split("\n");
  const starts = startsOf(lines);
  const tables: LocatedTable[] = [];
  let fence: string | null = null;
  for (let index = 0; index < lines.length; index += 1) {
    const [, marks = "", info = ""] = FENCE.exec(lines[index] ?? "") ?? [];
    if (fence !== null) {
      const closes: boolean = marks.startsWith(fence) && info.trim() === "";
      fence = closes ? null : fence;
    } else if (marks !== "") {
      fence = marks;
    } else if (startsTable(lines[index], lines[index + 1])) {
      const first = index;
      index += 1;
      while (isRow(lines[index + 1])) {
        index += 1;
      }
      const table = parseTable(lines.slice(first, index + 1));
      if (table) {
        tables.push({
          from: starts[first] ?? 0,
          to: (starts[index] ?? 0) + (lines[index]?.length ?? 0),
          indent: /^\s*/.exec(lines[first] ?? "")?.[0] ?? "",
          table,
        });
      }
    }
  }
  return tables;
}

export function placeIn(
  doc: Text,
  tables: LocatedTable[],
  position: number,
): TablePlace | null {
  const located = tables.find(
    ({ from, to }) => from <= position && position <= to,
  );
  if (!located) {
    return null;
  }
  const line = doc.lineAt(position);
  const index = line.number - doc.lineAt(located.from).number;
  const spans = cellSpans(line.text);
  const at = position - line.from;
  const column = Math.max(
    0,
    spans.filter(({ start }) => start <= at).length - 1,
  );
  const { from = 0, to = 0 } = spans[column] ?? {};
  return {
    located,
    cell: { row: Math.max(0, index - 1), column },
    offset: index === 1 ? 0 : Math.min(Math.max(at, from), to) - from,
  };
}

/** Where a place of a cell is in the note. */
export function positionOf(
  doc: Text,
  { from }: LocatedTable,
  cell: Cell,
  offset = 0,
): number {
  const line = doc.line(doc.lineAt(from).number + lineOf(cell));
  return line.from + placeInLine(line.text, cell.column, offset);
}

export function applyEdit(
  view: EditorView,
  { located, cell }: { located: LocatedTable; cell: Cell },
  edit: TableEdit,
  userEvent = "input",
): boolean {
  const edited = edit(located.table, cell);
  if (!edited) {
    return true;
  }
  const { doc } = view.state;
  if (edited.table === located.table) {
    view.dispatch({
      selection: {
        anchor: positionOf(doc, located, edited.cell, edited.offset),
      },
    });
    return true;
  }
  const lines = linesOf(edited.table, located.indent);
  const before = lines
    .slice(0, lineOf(edited.cell))
    .reduce((total, line) => total + line.length + 1, 0);
  const line = lines[lineOf(edited.cell)] ?? "";
  view.dispatch({
    changes: { from: located.from, to: located.to, insert: lines.join("\n") },
    selection: {
      anchor:
        located.from +
        before +
        placeInLine(line, edited.cell.column, edited.offset ?? 0),
    },
    userEvent,
  });
  return true;
}

/** Edits the table the cursor is in. */
export function editTable(edit: TableEdit) {
  return (view: EditorView): boolean => {
    const place = placeAtCursor(view);
    return place !== null && applyEdit(view, place, edit);
  };
}

export const nextCell = editTable(formatted(stepCell(1)));
export const previousCell = editTable(formatted(stepCell(-1)));

/** Goes to the text around the table, making room for it at the edges of the note. */
export function leaveTable(view: EditorView, step: 1 | -1): boolean {
  const located = placeAtCursor(view)?.located;
  if (!located) {
    return false;
  }
  const { doc } = view.state;
  if (step < 0) {
    view.dispatch({
      changes: { from: 0, insert: located.from === 0 ? "\n" : "" },
      selection: { anchor: Math.max(0, located.from - 1) },
      scrollIntoView: true,
    });
    return true;
  }
  const { room, at } = below(doc, located);
  view.dispatch({
    changes: { from: doc.length, insert: room },
    selection: { anchor: at },
    scrollIntoView: true,
  });
  return true;
}

/** A place of a note or, when it is inside a table, the one below it, with room to write there. */
export function outsideTable(
  text: string,
  at: number,
): { text: string; at: number } {
  const doc = Text.of(text.split("\n"));
  const place = placeIn(doc, tablesIn(doc), at);
  if (!place) {
    return { text, at };
  }
  const { room, at: next } = below(doc, place.located);
  return { text: text + room, at: next };
}

function below(doc: Text, { to }: LocatedTable): { room: string; at: number } {
  const rest = doc.sliceString(to);
  return rest.trim() === ""
    ? { room: "\n\n".slice(rest.length), at: to + 2 }
    : { room: "", at: to + 1 };
}

export function deleteTable(view: EditorView): boolean {
  const place = placeAtCursor(view);
  if (place) {
    const { from, to } = place.located;
    view.dispatch({
      changes: { from, to },
      selection: { anchor: from },
      userEvent: "delete",
    });
  }
  return place !== null;
}

export function insertTable(view: EditorView): boolean {
  return insertCells(view, [
    ["", ""],
    ["", ""],
  ]);
}

/** Inserts a table at the cursor, apart from other tables and from the text below. */
export function insertCells(view: EditorView, cells: string[][]): boolean {
  const { doc, selection } = view.state;
  const inside = placeAtCursor(view)?.located;
  const line = doc.lineAt(inside ? inside.to : selection.main.head);
  const blank = line.text.trim() === "";
  const above = line.number > 1 ? doc.line(line.number - 1) : null;
  const below = line.number < doc.lines ? doc.line(line.number + 1) : null;
  const followsTable =
    blank && above !== null && placeIn(doc, tablesIn(doc), above.to) !== null;
  const prefix = inside ? "\n\n" : blank && !followsTable ? "" : "\n";
  const suffix = below && below.text.trim() !== "" ? "\n" : "";
  const from = blank ? line.from : line.to;
  const width = Math.max(...cells.map((row) => row.length));
  const lines = formatTable({
    rows: cells.map((row) =>
      Array.from({ length: width }, (_, column) =>
        cellSource(row[column] ?? ""),
      ),
    ),
    aligns: Array.from({ length: width }, () => "none"),
  });
  view.dispatch({
    changes: { from, to: line.to, insert: prefix + lines.join("\n") + suffix },
    selection: {
      anchor: from + prefix.length + placeInLine(lines[0] ?? "", 0, 0),
    },
    userEvent: "input",
  });
  return true;
}

function placeAtCursor({ state }: EditorView): TablePlace | null {
  return placeIn(state.doc, tablesIn(state.doc), state.selection.main.head);
}

/** Also writes the table again, with its columns aligned, when nothing else changes. */
function formatted(edit: TableEdit): TableEdit {
  return (table, cell) => {
    const edited = edit(table, cell);
    return edited && { ...edited, table: { ...edited.table } };
  };
}

function startsTable(header = "", delimiter = ""): boolean {
  return (
    isRow(header) &&
    delimiter.includes("|") &&
    DELIMITER_ROW.test(delimiter) &&
    cellSpans(header).length === cellSpans(delimiter).length
  );
}

function isRow(line = ""): boolean {
  return /(?<!\\)\|/.test(line) && !OTHER_BLOCK.test(line);
}

function startsOf(lines: string[]): number[] {
  let start = 0;
  return lines.map((line) => {
    const current = start;
    start += line.length + 1;
    return current;
  });
}

function linesOf(table: Table, indent: string): string[] {
  return formatTable(table).map((line) => indent + line);
}

function lineOf({ row }: Cell): number {
  return row === 0 ? 0 : row + 1;
}

function placeInLine(line: string, column: number, offset: number): number {
  const { from = line.length, to = line.length } =
    cellSpans(line)[column] ?? {};
  return Math.min(from + offset, to);
}
