import { EditorSelection, EditorState, Text } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import {
  deleteTable,
  editTable,
  insertCells,
  insertTable,
  nextCell,
  previousCell,
  tablesIn,
} from "./tables";
import {
  alignTo,
  formatTable,
  insertColumn,
  insertRow,
  parseTable,
  removeColumn,
  removeRow,
} from "./tableModel";

const TABLE = "| a | b |\n| --- | --- |\n| 1 | 2 |";

function editor(doc: string, cursor: number): EditorView {
  return new EditorView({
    state: EditorState.create({
      doc,
      selection: EditorSelection.cursor(cursor),
    }),
  });
}

function cursorLine(view: EditorView): string {
  const head = view.state.selection.main.head;
  const line = view.state.doc.lineAt(head);
  return `${line.number}:${head - line.from}`;
}

describe("tables", () => {
  it("formats a table, padding the cells to their column and alignment", () => {
    // Arrange
    const table = parseTable(["|a|b|c|", "|-|:-:|--:|", "|long cell|x|"]);

    // Act
    const lines = table && formatTable(table);

    // Assert
    expect(lines).toEqual([
      "| a         |  b  |   c |",
      "| --------- | :-: | --: |",
      "| long cell |  x  |     |",
    ]);
  });

  it("keeps escaped pipes inside a cell", () => {
    // Arrange
    // Act
    const table = parseTable(["| a \\| b | c |", "| --- | --- |"]);

    // Assert
    expect(table?.rows).toEqual([["a \\| b", "c"]]);
  });

  it("moves to the next cell with Tab, adding a row after the last one", () => {
    // Arrange
    const view = editor(`${TABLE}\n\nafter`, TABLE.length - 2);

    // Act
    const moved = nextCell(view);

    // Assert
    expect(moved).toBe(true);
    expect(view.state.doc.toString()).toBe(
      "| a   | b   |\n| --- | --- |\n| 1   | 2   |\n|     |     |\n\nafter",
    );
    expect(cursorLine(view)).toBe("4:2");
    view.destroy();
  });

  it("moves back a cell with Shift-Tab and ignores Tab outside tables", () => {
    // Arrange
    const view = editor(`${TABLE}\ntext`, TABLE.length - 2);
    const outside = editor("plain text", 3);

    // Act
    previousCell(view);
    const ignored = nextCell(outside);

    // Assert
    expect(cursorLine(view)).toBe("3:2");
    expect(ignored).toBe(false);
    view.destroy();
    outside.destroy();
  });

  it("adds and deletes rows and columns and aligns the column under the cursor", () => {
    // Arrange
    const view = editor(TABLE, 2);

    // Act
    editTable(insertColumn(1))(view);
    editTable(insertRow(1))(view);
    editTable(alignTo("right"))(view);
    const grown = view.state.doc.toString();
    editTable(removeColumn)(view);
    editTable(removeRow)(view);

    // Assert
    expect(grown).toBe(
      "| a   |     | b   |\n| --- | --: | --- |\n|     |     |     |\n| 1   |     | 2   |",
    );
    expect(view.state.doc.toString()).toBe(
      "| a   | b   |\n| --- | --- |\n| 1   | 2   |",
    );
    view.destroy();
  });

  it("inserts an empty table at the cursor", () => {
    // Arrange
    const view = editor("intro\n", 6);

    // Act
    insertTable(view);

    // Assert
    expect(view.state.doc.toString()).toBe(
      "intro\n\n|     |     |\n| --- | --- |\n|     |     |",
    );
    expect(cursorLine(view)).toBe("3:2");
    view.destroy();
  });

  it("finds the tables of a note, also without pipes around", () => {
    // Arrange
    const doc = Text.of([
      "a | b",
      "--- | ---",
      "1 | 2",
      "text",
      "```",
      "| code |",
      "| ---- |",
      "```",
      "> | quote |",
      "> | ----- |",
      "| not | a table |",
      "| --- |",
      "",
      "  | c |",
      "  | - |",
    ]);

    // Act
    const tables = tablesIn(doc);

    // Assert
    expect(
      tables.map(({ from, to, indent }) => [indent, doc.sliceString(from, to)]),
    ).toEqual([
      ["", "a | b\n--- | ---\n1 | 2"],
      ["  ", "  | c |\n  | - |"],
    ]);
  });

  it("keeps the indentation of a table", () => {
    // Arrange
    const view = editor("- item\n  | a |\n  | - |", 12);

    // Act
    editTable(insertRow(1))(view);

    // Assert
    expect(view.state.doc.toString()).toBe(
      "- item\n  | a   |\n  | --- |\n  |     |",
    );
    view.destroy();
  });

  it.each([
    ["after the table the cursor is in", TABLE, 2, `${TABLE}\n\nNEW`],
    [
      "apart from a table just above",
      `${TABLE}\n`,
      TABLE.length + 1,
      `${TABLE}\n\nNEW`,
    ],
    ["apart from the text below", "\ntext", 0, "NEW\n\ntext"],
    ["apart from the text of its line", "intro", 2, "intro\n\nNEW"],
    ["apart from the text above", "intro\n", 6, "intro\n\nNEW"],
    ["where the cursor is after a blank line", "intro\n\n", 7, "intro\n\nNEW"],
  ])("inserts a table %s", (_case, doc, cursor, expected) => {
    // Arrange
    const view = editor(doc, cursor);

    // Act
    insertCells(view, [["x"], ["1|2"]]);

    // Assert
    expect(view.state.doc.toString()).toBe(
      expected.replace("NEW", "| x    |\n| ---- |\n| 1\\|2 |"),
    );
    view.destroy();
  });

  it("deletes the whole table", () => {
    // Arrange
    const view = editor(`before\n${TABLE}\nafter`, 12);

    // Act
    deleteTable(view);

    // Assert
    expect(view.state.doc.toString()).toBe("before\n\nafter");
    view.destroy();
  });
});
