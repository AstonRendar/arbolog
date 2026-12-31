import { describe, expect, it } from "vitest";
import {
  alignTo,
  cellSource,
  cellText,
  duplicateColumn,
  duplicateRow,
  fillFrom,
  formatTable,
  insertColumn,
  insertRow,
  moveColumnTo,
  moveRowTo,
  parseTable,
  removeColumn,
  removeRow,
  sortRows,
  writeCell,
  type Cell,
  type Table,
  type TableEdit,
} from "./tableModel";

const FRUIT: Table = {
  rows: [
    ["name", "price"],
    ["pear", "10"],
    ["apple", "9"],
    ["fig", ""],
  ],
  aligns: ["none", "right"],
};

describe("table model", () => {
  it.each<[string, TableEdit, Cell, string[][], Cell]>([
    [
      "a row before",
      insertRow(0),
      at(1, 1),
      [["name", "price"], ["", ""], ...FRUIT.rows.slice(1)],
      at(1, 1),
    ],
    [
      "a row after",
      insertRow(1),
      at(3, 0),
      [...FRUIT.rows, ["", ""]],
      at(4, 0),
    ],
    [
      "a copy of the row",
      duplicateRow,
      at(1, 0),
      [["name", "price"], ["pear", "10"], ...FRUIT.rows.slice(1)],
      at(2, 0),
    ],
    [
      "the row in another place",
      moveRowTo(3),
      at(1, 0),
      [
        ["name", "price"],
        ["apple", "9"],
        ["fig", ""],
        ["pear", "10"],
      ],
      at(3, 0),
    ],
    ["one row less", removeRow, at(3, 1), FRUIT.rows.slice(0, 3), at(2, 1)],
    [
      "the next row as header when it goes",
      removeRow,
      at(0, 0),
      FRUIT.rows.slice(1),
      at(0, 0),
    ],
    [
      "the text of the cell",
      writeCell("a|b\nc", 2),
      at(1, 0),
      [["name", "price"], ["a\\|b<br>c", "10"], ...FRUIT.rows.slice(2)],
      at(1, 0),
    ],
  ])("leaves %s", (_case, edit, cell, rows, next) => {
    // Act
    const edited = edit(FRUIT, cell);

    // Assert
    expect(edited?.table.rows).toEqual(rows);
    expect(edited?.cell).toEqual(next);
  });

  it.each<[string, TableEdit, string[], Table["aligns"]]>([
    [
      "before",
      insertColumn(0),
      ["name", "", "price"],
      ["none", "none", "right"],
    ],
    [
      "after",
      insertColumn(1),
      ["name", "price", ""],
      ["none", "right", "none"],
    ],
    [
      "copied",
      duplicateColumn,
      ["name", "price", "price"],
      ["none", "right", "right"],
    ],
    ["moved", moveColumnTo(0), ["price", "name"], ["right", "none"]],
    ["deleted", removeColumn, ["name"], ["none"]],
    ["aligned", alignTo("center"), ["name", "price"], ["none", "center"]],
    [
      "no longer aligned",
      alignTo("right"),
      ["name", "price"],
      ["none", "none"],
    ],
  ])("changes a column: %s", (_case, edit, header, aligns) => {
    // Act
    const edited = edit(FRUIT, at(0, 1));

    // Assert
    expect(edited?.table.rows[0]).toEqual(header);
    expect(edited?.table.aligns).toEqual(aligns);
  });

  it("sorts by text or by number, with the header first and the blanks last", () => {
    // Act
    const names = sortRows("ascending")(FRUIT, at(1, 0));
    const prices = sortRows("ascending")(FRUIT, at(1, 1));
    const dearest = sortRows("descending")(FRUIT, at(1, 1));

    // Assert
    expect(columnOf(names?.table, 0)).toEqual(["name", "apple", "fig", "pear"]);
    expect(columnOf(prices?.table, 1)).toEqual(["price", "9", "10", ""]);
    expect(columnOf(dearest?.table, 1)).toEqual(["price", "10", "9", ""]);
  });

  it("pastes cells from one on, growing the table as needed", () => {
    // Act
    const edited = fillFrom([
      ["1", "2"],
      ["3|4", "5\n6"],
    ])(FRUIT, at(3, 1));

    // Assert
    expect(edited?.table.rows).toEqual([
      ["name", "price", ""],
      ["pear", "10", ""],
      ["apple", "9", ""],
      ["fig", "1", "2"],
      ["", "3\\|4", "5<br>6"],
    ]);
    expect(edited?.table.aligns).toEqual(["none", "right", "none"]);
  });

  it("does not delete the last row nor the last column", () => {
    // Arrange
    const single = { rows: [["only"]], aligns: ["none" as const] };

    // Act
    const edits = [removeRow, removeColumn].map((edit) =>
      edit(single, at(0, 0)),
    );

    // Assert
    expect(edits).toEqual([null, null]);
  });

  it("keeps the cells that a row has over the header", () => {
    // Act
    const table = parseTable(["| a |", "| - |", "| 1 | extra |"]);

    // Assert
    expect(table && formatTable(table)).toEqual([
      "| a   |       |",
      "| --- | ----- |",
      "| 1   | extra |",
    ]);
  });

  it.each([
    ["a \\| b", "a | b"],
    ["one<br>two<br/>three", "one\ntwo\nthree"],
  ])("reads the cell %j as %j", (source, text) => {
    // Act
    const read = cellText(source);
    const written = cellSource(text);

    // Assert
    expect(read).toBe(text);
    expect(written).toBe(source.replace("<br/>", "<br>"));
  });
});

function at(row: number, column: number): Cell {
  return { row, column };
}

function columnOf(table: Table | undefined, column: number) {
  return table?.rows.map((row) => row[column]);
}
