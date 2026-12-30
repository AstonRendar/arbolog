import type { TableCommand } from "../store/editorCommandStore";

/** What changes a table, for the menus of its rows and columns and the command palette. */
export type TableAction = { id: string; command: TableCommand; label: string };

/** The actions on a row, in the groups their menu shows. */
export const ROW_ACTIONS: TableAction[][] = [
  [
    action("table-row-before", "tableAddRowBefore", "addRowBefore"),
    action("table-row-after", "tableAddRow", "addRow"),
  ],
  [
    action("table-row-up", "tableMoveRowUp", "moveRowUp"),
    action("table-row-down", "tableMoveRowDown", "moveRowDown"),
    action("table-row-copy", "tableDuplicateRow", "duplicateRow"),
  ],
  [action("table-row-delete", "tableDeleteRow", "deleteRow")],
];

/** The actions on a column, in the groups their menu shows. */
export const COLUMN_ACTIONS: TableAction[][] = [
  [
    action("table-col-before", "tableAddColumnBefore", "addColumnBefore"),
    action("table-col-after", "tableAddColumn", "addColumn"),
  ],
  [
    action("table-col-left", "tableMoveColumnLeft", "moveColumnLeft"),
    action("table-col-right", "tableMoveColumnRight", "moveColumnRight"),
    action("table-col-copy", "tableDuplicateColumn", "duplicateColumn"),
  ],
  [
    {
      id: "arbolog:table-sort-ascending",
      command: "tableSortAscending",
      label: "editor.table.sortAscending",
    },
    {
      id: "arbolog:table-sort-descending",
      command: "tableSortDescending",
      label: "editor.table.sortDescending",
    },
  ],
  [
    action("table-col-align-left", "tableAlignLeft", "alignLeft"),
    action("table-col-align-center", "tableAlignCenter", "alignCenter"),
    action("table-col-align-right", "tableAlignRight", "alignRight"),
  ],
  [action("table-col-delete", "tableDeleteColumn", "deleteColumn")],
];

export const INSERT_TABLE = action("insert-table", "insertTable", "insert");

export const DELETE_TABLE: TableAction = {
  id: "arbolog:table-delete",
  command: "tableDelete",
  label: "editor.table.delete",
};

export const TABLE_ACTIONS: TableAction[] = [
  INSERT_TABLE,
  ...ROW_ACTIONS.flat(),
  ...COLUMN_ACTIONS.flat(),
  DELETE_TABLE,
];

function action(id: string, command: TableCommand, label: string): TableAction {
  return { id: `editor:${id}`, command, label: `editor.table.${label}` };
}
