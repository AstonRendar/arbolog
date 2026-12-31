export type Align = "none" | "left" | "center" | "right";

/** The first row is the header; the cells keep their Markdown, with `\|` and `<br>`. */
export type Table = { rows: string[][]; aligns: Align[] };
export type Cell = { row: number; column: number };

/** What an edit leaves and the cell to go to, at a place of its source; `null` when it cannot be done. */
export type TableEdit = (
  table: Table,
  cell: Cell,
) => { table: Table; cell: Cell; offset?: number } | null;

type CellSpan = { start: number; from: number; to: number };

const CELL_SEPARATOR = /(?<!\\)\|/;
const DELIMITER = /^\s*:?-+:?\s*$/;
const LINE_BREAK = /<br\s*\/?>/gi;
const MIN_WIDTH = 3;

export function parseTable(lines: string[]): Table | null {
  const [header, delimiter, ...body] = lines.map(cellsOf);
  if (
    !header ||
    !delimiter ||
    !delimiter.every((cell) => DELIMITER.test(cell))
  ) {
    return null;
  }
  const rows = [header, ...body];
  const columns = Math.max(...rows.map((row) => row.length));
  return {
    rows: rows.map((row) => widened(row, columns, "")),
    aligns: widened(delimiter, columns, "").map(alignOf),
  };
}

export function formatTable({ rows, aligns }: Table): string[] {
  const widths = aligns.map((_, column) =>
    Math.max(MIN_WIDTH, ...rows.map((row) => (row[column] ?? "").length)),
  );
  const line = (cells: string[]) => `| ${cells.join(" | ")} |`;
  const [header = [], ...body] = rows.map((row) =>
    line(
      row.map((cell, column) => pad(cell, widths[column] ?? 0, aligns[column])),
    ),
  );
  const delimiter = line(
    aligns.map((align, column) => delimiterOf(align, widths[column] ?? 0)),
  );
  return [String(header), delimiter, ...body];
}

/** The text of a cell as it is written by hand, from its Markdown in the table. */
export function cellText(source: string): string {
  return source.replace(LINE_BREAK, "\n").replace(/\\\|/g, "|");
}

export function cellSource(text: string): string {
  return text.trim().replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
}

/** The place in the source of a cell of a place in its text. */
export function sourceOffset(text: string, offset: number): number {
  const leading = text.length - text.trimStart().length;
  const before = text.trim().slice(0, Math.max(0, offset - leading));
  return before.replace(/\|/g, "\\|").replace(/\n/g, "<br>").length;
}

/** Where each cell of a line starts and where its content is. */
export function cellSpans(line: string): CellSpan[] {
  const opening = /^\s*\|?/.exec(line)?.[0].length ?? 0;
  const closing = /(?<!\\)\|\s*$/.exec(line)?.index ?? line.length;
  let start = opening;
  return line
    .slice(opening, Math.max(opening, closing))
    .split(CELL_SEPARATOR)
    .map((cell) => {
      const content = cell.trim();
      const leading =
        content === ""
          ? Math.min(1, cell.length)
          : cell.length - cell.trimStart().length;
      const from = start + leading;
      const span = { start, from, to: from + content.length };
      start += cell.length + 1;
      return span;
    });
}

export function cellsOf(line: string): string[] {
  return cellSpans(line).map(({ from, to }) => line.slice(from, to));
}

export const insertRow =
  (offset: 0 | 1): TableEdit =>
  (table, { row, column }) => ({
    table: {
      ...table,
      rows: inserted(
        table.rows,
        row + offset,
        table.aligns.map(() => ""),
      ),
    },
    cell: { row: row + offset, column },
  });

export const insertColumn =
  (offset: 0 | 1): TableEdit =>
  (table, { row, column }) => ({
    table: {
      rows: table.rows.map((cells) => inserted(cells, column + offset, "")),
      aligns: inserted(table.aligns, column + offset, "none"),
    },
    cell: { row, column: column + offset },
  });

export const duplicateRow: TableEdit = (table, { row, column }) => ({
  table: {
    ...table,
    rows: inserted(table.rows, row + 1, [...(table.rows[row] ?? [])]),
  },
  cell: { row: row + 1, column },
});

export const duplicateColumn: TableEdit = (table, { row, column }) => ({
  table: {
    rows: table.rows.map((cells) =>
      inserted(cells, column + 1, cells[column] ?? ""),
    ),
    aligns: inserted(table.aligns, column + 1, table.aligns[column] ?? "none"),
  },
  cell: { row, column: column + 1 },
});

export const moveRowTo =
  (target: number): TableEdit =>
  (table, { row, column }) =>
    table.rows[target] === undefined || target === row
      ? null
      : {
          table: { ...table, rows: moved(table.rows, row, target) },
          cell: { row: target, column },
        };

export const moveColumnTo =
  (target: number): TableEdit =>
  (table, { row, column }) =>
    table.aligns[target] === undefined || target === column
      ? null
      : {
          table: {
            rows: table.rows.map((cells) => moved(cells, column, target)),
            aligns: moved(table.aligns, column, target),
          },
          cell: { row, column: target },
        };

export const moveRowBy =
  (step: 1 | -1): TableEdit =>
  (table, cell) =>
    moveRowTo(cell.row + step)(table, cell);

export const moveColumnBy =
  (step: 1 | -1): TableEdit =>
  (table, cell) =>
    moveColumnTo(cell.column + step)(table, cell);

export const removeRow: TableEdit = (table, { row, column }) =>
  table.rows.length <= 1
    ? null
    : {
        table: { ...table, rows: without(table.rows, row) },
        cell: { row: Math.min(row, table.rows.length - 2), column },
      };

export const removeColumn: TableEdit = (table, { row, column }) =>
  table.aligns.length <= 1
    ? null
    : {
        table: {
          rows: table.rows.map((cells) => without(cells, column)),
          aligns: without(table.aligns, column),
        },
        cell: { row, column: Math.min(column, table.aligns.length - 2) },
      };

/** Aligns the column, or stops aligning it when it already is. */
export const alignTo =
  (align: Align): TableEdit =>
  (table, cell) => ({
    table: {
      ...table,
      aligns: table.aligns.map((current, column) =>
        column !== cell.column ? current : current === align ? "none" : align,
      ),
    },
    cell,
  });

export const sortRows =
  (direction: "ascending" | "descending"): TableEdit =>
  (table, cell) => {
    const [header = [], ...body] = table.rows;
    const keyOf = (row: string[]) =>
      cellText(row[cell.column] ?? "").replace(/[*_~=`[\]]/g, "");
    const compare = comparisonOf(body.map(keyOf));
    const sign = direction === "ascending" ? 1 : -1;
    const written = body.filter((row) => keyOf(row) !== "");
    const blank = body.filter((row) => keyOf(row) === "");
    written.sort((a, b) => sign * compare(keyOf(a), keyOf(b)));
    return { table: { ...table, rows: [header, ...written, ...blank] }, cell };
  };

export const writeCell =
  (text: string, offset: number): TableEdit =>
  (table, cell) => {
    const source = cellSource(text);
    const place = { cell, offset: sourceOffset(text, offset) };
    return table.rows[cell.row]?.[cell.column] === source
      ? { table, ...place }
      : { table: withCells(table, cell, [[source]]), ...place };
  };

/** Writes a block of cells from a cell on, with the rows and columns it needs. */
export const fillFrom =
  (cells: string[][]): TableEdit =>
  (table, cell) => ({
    table: withCells(
      table,
      cell,
      cells.map((row) => row.map(cellSource)),
    ),
    cell,
  });

/** The cell a number of steps away, with a new row after the last one. */
export const stepCell =
  (step: 1 | -1): TableEdit =>
  (table, { row, column }) => {
    const columns = table.aligns.length;
    const index = Math.max(0, row * columns + column + step);
    const cell = { row: Math.floor(index / columns), column: index % columns };
    return cell.row < table.rows.length
      ? { table, cell }
      : { table: insertRow(1)(table, { row, column })?.table ?? table, cell };
  };

function withCells(table: Table, { row, column }: Cell, cells: string[][]) {
  const height = Math.max(table.rows.length, row + cells.length);
  const width = Math.max(
    table.aligns.length,
    ...cells.map((line) => column + line.length),
  );
  return {
    rows: Array.from({ length: height }, (_, y) =>
      Array.from(
        { length: width },
        (_, x) => cells[y - row]?.[x - column] ?? table.rows[y]?.[x] ?? "",
      ),
    ),
    aligns: widened<Align>(table.aligns, width, "none"),
  };
}

function comparisonOf(keys: string[]): (a: string, b: string) => number {
  const written = keys.filter((key) => key !== "");
  if (written.every((key) => !Number.isNaN(numberOf(key)))) {
    return (a, b) => numberOf(a) - numberOf(b);
  }
  return new Intl.Collator(undefined, { numeric: true, sensitivity: "base" })
    .compare;
}

function numberOf(text: string): number {
  return Number(text.replace(",", "."));
}

function widened<T>(items: T[], length: number, blank: T): T[] {
  return Array.from({ length }, (_, index) => items[index] ?? blank);
}

function inserted<T>(items: T[], at: number, item: T): T[] {
  return [...items.slice(0, at), item, ...items.slice(at)];
}

function without<T>(items: T[], at: number): T[] {
  return items.filter((_, index) => index !== at);
}

function moved<T>(items: T[], from: number, to: number): T[] {
  const item = items[from];
  return item === undefined ? items : inserted(without(items, from), to, item);
}

function alignOf(cell: string): Align {
  const left = cell.startsWith(":");
  const right = cell.endsWith(":");
  if (left && right) {
    return "center";
  }
  if (right) {
    return "right";
  }
  return left ? "left" : "none";
}

function delimiterOf(align: Align, width: number): string {
  switch (align) {
    case "left":
      return `:${"-".repeat(width - 1)}`;
    case "right":
      return `${"-".repeat(width - 1)}:`;
    case "center":
      return `:${"-".repeat(width - 2)}:`;
    default:
      return "-".repeat(width);
  }
}

function pad(cell: string, width: number, align: Align = "none"): string {
  const space = width - cell.length;
  if (align === "right") {
    return " ".repeat(space) + cell;
  }
  if (align === "center") {
    const left = Math.floor(space / 2);
    return " ".repeat(left) + cell + " ".repeat(space - left);
  }
  return cell + " ".repeat(space);
}
