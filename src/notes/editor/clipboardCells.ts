import { cellText, parseTable } from "./tableModel";

type Clipboard = Pick<DataTransfer, "getData">;

/** The cells copied from a spreadsheet, when there is nothing else and they are more than one. */
export function spreadsheetCells(clipboard: Clipboard): string[][] | null {
  const html = clipboard.getData("text/html");
  if (!/<table[\s>]/i.test(html)) {
    return null;
  }
  const { body } = new DOMParser().parseFromString(html, "text/html");
  body.querySelectorAll("style, script").forEach((element) => element.remove());
  body.querySelectorAll("br").forEach((element) => element.replaceWith("\n"));
  const table = body.querySelector("table");
  if (!table || body.textContent?.trim() !== table.textContent?.trim()) {
    return null;
  }
  const cells = [...table.rows].map((row) =>
    [...row.cells].flatMap((cell) => [
      cell.textContent?.trim() ?? "",
      ...Array.from({ length: cell.colSpan - 1 }, () => ""),
    ]),
  );
  return cells.flat().length > 1 ? cells : null;
}

/** What is pasted inside a table as cells: also Markdown tables and text with tabs. */
export function pastedCells(clipboard: Clipboard): string[][] | null {
  const text = clipboard.getData("text/plain").replace(/\r?\n$/, "");
  const lines = text.split(/\r?\n/);
  const markdown = text.includes("|") ? parseTable(lines) : null;
  return (
    markdown?.rows.map((row) => row.map(cellText)) ??
    spreadsheetCells(clipboard) ??
    (text.includes("\t") ? lines.map((line) => line.split("\t")) : null)
  );
}
