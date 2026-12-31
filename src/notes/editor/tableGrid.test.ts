import { history } from "@codemirror/commands";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cellEditorOf, tableGrids, type TableHandlers } from "./tableGrid";

const TABLE = "| name | price |\n| --- | --- |\n| **pear** | 10 |\n| a\\|b | |";
const NOTE = `before\n\n${TABLE}\n\nafter`;

describe("table grid", () => {
  let view: EditorView;

  afterEach(() => {
    view.destroy();
    vi.restoreAllMocks();
  });

  it("shows a table as a grid with its Markdown rendered", () => {
    // Act
    open(NOTE);

    // Assert
    expect(texts()).toEqual([
      ["name", "price"],
      ["pear", "10"],
      ["a|b", ""],
    ]);
    expect(cell(1, 0).querySelector("strong")).toHaveTextContent("pear");
    expect(view.contentDOM).not.toHaveTextContent("---");
  });

  it("writes in the note what is typed in a cell, without losing the place", async () => {
    // Arrange
    open(NOTE);
    press(cell(2, 1));
    const editor = cellEditorOf(view);

    // Act
    type("two ");
    const afterSpace = editor?.state.doc.toString();
    type("|");

    // Assert
    expect(afterSpace).toBe("two ");
    expect(cellEditorOf(view)).toBe(editor);
    expect(editor?.hasFocus).toBe(true);
    expect(view.state.doc.toString()).toBe(
      "before\n\n| name     | price  |\n| -------- | ------ |\n| **pear** | 10     |\n| a\\|b     | two \\| |\n\nafter",
    );
  });

  it("only touches the note when something is written", async () => {
    // Arrange
    open(NOTE);

    // Act
    press(cell(1, 0));
    await userEvent.keyboard("{Tab}{Enter}{ArrowLeft}{Escape}");

    // Assert
    expect(view.state.doc.toString()).toBe(NOTE);
    expect(view.hasFocus).toBe(true);
    expect(view.state.sliceDoc(view.state.selection.main.head)).toBe("\nafter");
  });

  it("goes from cell to cell with the keyboard and adds a row at the end", async () => {
    // Arrange
    open(NOTE);
    press(cell(1, 1));
    const visited: (string | undefined)[] = [];
    const visit = async (keys: string) => {
      await userEvent.keyboard(keys);
      visited.push(cellEditorOf(view)?.state.doc.toString());
    };

    // Act
    await visit("{Tab}");
    await visit("{Shift>}{Tab}{/Shift}");
    await visit("{ArrowUp}");
    await visit(
      "{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}",
    );
    await visit("{ArrowDown}{Enter}");
    await visit("{Enter}");

    // Assert
    expect(visited).toEqual(["a|b", "10", "price", "name", "a|b", ""]);
    expect(texts()).toHaveLength(4);
  });

  it("breaks a line inside a cell with Shift+Enter", async () => {
    // Arrange
    open(NOTE);
    press(cell(1, 1));

    // Act
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    type("11");
    await userEvent.keyboard("{Escape}");

    // Assert
    expect(view.state.doc.toString()).toContain("| 10<br>11 |");
    expect(cell(1, 1).querySelector("br")).not.toBeNull();
  });

  it("undoes from the cell and stays in it", async () => {
    // Arrange
    open(NOTE);
    press(cell(1, 1));
    type("0");
    const written = view.state.doc.toString();

    // Act
    await userEvent.keyboard("{Control>}z{/Control}");

    // Assert
    expect(written).toContain("| 100 ");
    expect(view.state.doc.toString()).toBe(NOTE);
    expect(cellEditorOf(view)?.state.doc.toString()).toBe("10");
    expect(cellEditorOf(view)?.hasFocus).toBe(true);
  });

  it("adds a row and a column from its edges", () => {
    // Arrange
    open(NOTE);

    // Act
    fireEvent.click(button("Add row"));
    fireEvent.click(button("Add column"));

    // Assert
    expect(texts()).toEqual([
      ["name", "price", ""],
      ["pear", "10", ""],
      ["a|b", "", ""],
      ["", "", ""],
    ]);
    expect(cellEditorOf(view)?.hasFocus).toBe(true);
  });

  it("moves rows and columns by dragging their handles", () => {
    // Arrange
    open(NOTE);
    placeCellsEvery(100, 30);

    // Act
    drag(buttons("Row options")[1], { clientY: 40 }, { clientY: 80 });
    placeCellsEvery(100, 30);
    drag(buttons("Column options")[1], { clientX: 150 }, { clientX: 20 });

    // Assert
    expect(texts()).toEqual([
      ["price", "name"],
      ["", "a|b"],
      ["10", "pear"],
    ]);
  });

  it("opens the menu of a row or a column when its handle is only pressed", () => {
    // Arrange
    const menu = vi.fn();
    open(NOTE, { menu });

    // Act
    tap(buttons("Row options")[2]);
    const row = cellEditorOf(view)?.state.doc.toString();
    tap(buttons("Column options")[1]);
    const column = cellEditorOf(view)?.state.doc.toString();

    // Assert
    expect(menu.mock.calls.map(([, , part]) => part as string)).toEqual([
      "row",
      "column",
    ]);
    expect([row, column]).toEqual(["a|b", ""]);
  });

  it("opens the menu with the click of a tap, which would close it if it was open before", () => {
    // Arrange
    const menu = vi.fn();
    open(NOTE, { menu });
    const handle = buttons("Row options")[2];

    // Act
    drag(handle);
    const before = menu.mock.calls.length;
    fireEvent.click(handle as HTMLElement);

    // Assert
    expect(before).toBe(0);
    expect(menu).toHaveBeenCalledOnce();
  });

  it("does not open the menu of a row dragged back to its place", () => {
    // Arrange
    const menu = vi.fn();
    open(NOTE, { menu });
    placeCellsEvery(100, 20);
    const handle = buttons("Row options")[1];

    // Act
    drag(handle, { clientY: 22 }, { clientY: 36 });
    fireEvent.click(handle as HTMLElement);

    // Assert
    expect(menu).not.toHaveBeenCalled();
    expect(view.state.doc.toString()).toBe(NOTE);
  });

  it("goes in from the text with the arrows and never joins text to a table", async () => {
    // Arrange
    open(`before\n${TABLE}\nafter`);
    const places: (string | undefined)[] = [];
    const from = async (position: number, keys: string) => {
      view.focus();
      view.dispatch({ selection: { anchor: position } });
      await userEvent.keyboard(keys);
      places.push(cellEditorOf(view)?.state.doc.toString());
    };
    const below = 7 + TABLE.length + 1;

    // Act
    await from(6, "{ArrowRight}");
    await from(6, "{Delete}");
    await from(below, "{ArrowLeft}");
    await from(below, "{Backspace}");

    // Assert
    expect(places).toEqual(["name", "name", "", ""]);
    expect(view.state.doc.toString()).toBe(`before\n${TABLE}\nafter`);
  });

  it.each([
    ["text", "bajo", "\n\nbajo\nafter"],
    ["a new row", "| fig | 3 |", "\n| fig | 3 |\nafter"],
  ])(
    "leaves %s written right below it where it belongs",
    (_case, text, rest) => {
      // Arrange
      open(`${TABLE}\n\nafter`);

      // Act
      view.dispatch({ selection: { anchor: TABLE.length + 1 } });
      view.dispatch(view.state.replaceSelection(text), {
        userEvent: "input.type",
      });

      // Assert
      expect(view.state.doc.toString()).toBe(`${TABLE}${rest}`);
      expect(view.state.selection.main.head).toBe(
        view.state.doc.toString().indexOf("\nafter"),
      );
    },
  );

  it("makes room to write around a table that fills the note", async () => {
    // Arrange
    open(TABLE);

    // Act
    press(cell(2, 0));
    await userEvent.keyboard("{ArrowDown}");
    const below = view.state.doc.toString();
    press(cell(0, 0));
    await userEvent.keyboard("{ArrowUp}");

    // Assert
    expect(below).toBe(`${TABLE}\n\n`);
    expect(view.state.doc.toString()).toBe(`\n${TABLE}\n\n`);
    expect(view.state.selection.main.head).toBe(0);
  });

  it("does not take the focus of what is being used outside", () => {
    // Arrange
    open(NOTE);
    press(cell(1, 0));
    const outside = document.body.appendChild(document.createElement("input"));
    outside.focus();

    // Act
    view.dispatch({ changes: { from: 0, insert: "text " } });

    // Assert
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  it("shows the source of what is selected inside, such as a search match", () => {
    // Arrange
    open(NOTE);
    const from = NOTE.indexOf("pear");

    // Act
    view.dispatch({ selection: { anchor: from, head: from + 4 } });
    const source = view.contentDOM.textContent;
    view.dispatch({ selection: { anchor: 0 } });

    // Assert
    expect(source).toContain("| **pear** | 10 |");
    expect(texts()).toHaveLength(3);
  });

  it("pastes the cells of a spreadsheet from the active one", () => {
    // Arrange
    open(NOTE);
    press(cell(1, 1));

    // Act
    paste(cellEditorOf(view)?.contentDOM, {
      "text/plain": "1\t2\n3\t4",
      "text/html":
        "<style>td{}</style><table><tr><td>1</td><td>2</td></tr><tr><td>3</td><td>4<br>5</td></tr></table>",
    });

    // Assert
    expect(texts()).toEqual([
      ["name", "price", ""],
      ["pear", "1", "2"],
      ["a|b", "3", "4\n5"],
    ]);
  });

  it("turns the cells of a spreadsheet pasted in the text into a table", () => {
    // Arrange
    open("");
    const html = "<table><tr><td>a</td><td>b</td></tr></table>";

    // Act
    paste(view.contentDOM, { "text/plain": "a\tb", "text/html": html });
    const pasted = view.state.doc.toString();
    view.dispatch({ changes: { from: 0, to: view.state.doc.length } });
    paste(view.contentDOM, {
      "text/plain": "intro a b",
      "text/html": `<p>intro</p>${html}`,
    });

    // Assert
    expect(pasted).toBe("| a   | b   |\n| --- | --- |");
    expect(view.state.doc.toString()).toBe("intro a b");
  });

  it("follows the links of a cell with the modifier", () => {
    // Arrange
    const follow = vi.fn();
    open("| [[Plan\\|the plan]] |\n| --- |", { follow });
    const link = cell(0, 0).querySelector("a") as HTMLElement;

    // Act
    fireEvent.mouseDown(link, { ctrlKey: true });

    // Assert
    expect(follow).toHaveBeenCalledWith("Plan", "here");
    expect(cellEditorOf(view)).toBeNull();
  });

  function open(doc: string, handlers: Partial<TableHandlers> = {}) {
    view = new EditorView({
      parent: document.body,
      state: EditorState.create({
        doc,
        extensions: [
          history(),
          tableGrids({
            writing: [],
            follow: vi.fn(),
            searchTag: vi.fn(),
            preview: vi.fn(),
            menu: vi.fn(),
            attach: vi.fn(),
            ...handlers,
          }),
        ],
      }),
    });
    vi.spyOn(EditorView.prototype, "posAtCoords").mockReturnValue(null);
  }

  function rows() {
    return [...view.dom.querySelectorAll<HTMLElement>(".cm-table tr")].map(
      (row) => [...row.querySelectorAll<HTMLElement>(".cm-table-cell")],
    );
  }

  function texts() {
    return rows().map((row) => row.map((content) => content.textContent));
  }

  function cell(row: number, column: number) {
    return rows()[row]?.[column] as HTMLElement;
  }

  function buttons(label: string) {
    return [
      ...view.dom.querySelectorAll<HTMLElement>(`[aria-label="${label}"]`),
    ];
  }

  function button(label: string) {
    return buttons(label)[0] as HTMLElement;
  }

  function press(element: HTMLElement) {
    fireEvent.mouseDown(element);
  }

  function type(text: string) {
    const editor = cellEditorOf(view);
    editor?.dispatch(editor.state.replaceSelection(text), {
      userEvent: "input.type",
    });
  }

  function drag(
    handle: HTMLElement | undefined,
    start: MouseEventInit = {},
    end: MouseEventInit = start,
  ) {
    fireEvent(handle as HTMLElement, pointer("pointerdown", start));
    fireEvent(window, pointer("pointermove", end));
    fireEvent(window, pointer("pointerup", end));
  }

  function tap(handle: HTMLElement | undefined) {
    drag(handle);
    fireEvent.click(handle as HTMLElement);
  }

  function pointer(type: string, init: MouseEventInit) {
    return new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
  }

  function placeCellsEvery(width: number, height: number) {
    rows().forEach((row, y) =>
      row.forEach((content, x) => {
        const element = content.closest("th, td") as HTMLElement;
        element.getBoundingClientRect = () =>
          new DOMRect(x * width, y * height, width, height);
      }),
    );
  }

  function paste(
    target: HTMLElement | undefined,
    contents: Record<string, string>,
  ) {
    fireEvent.paste(target as HTMLElement, {
      clipboardData: {
        files: [],
        getData: (type: string) => contents[type] ?? "",
      },
    });
  }
});
