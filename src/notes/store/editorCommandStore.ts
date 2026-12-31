import { create } from "zustand";

export type FormatCommand =
  | "bold"
  | "italic"
  | "strikethrough"
  | "highlight"
  | "code"
  | "link"
  | "bulletList"
  | "numberedList"
  | "quote"
  | `heading${0 | 1 | 2 | 3 | 4 | 5 | 6}`;

export type TableCommand =
  | "insertTable"
  | "tableAddRowBefore"
  | "tableAddRow"
  | "tableMoveRowUp"
  | "tableMoveRowDown"
  | "tableDuplicateRow"
  | "tableDeleteRow"
  | "tableAddColumnBefore"
  | "tableAddColumn"
  | "tableMoveColumnLeft"
  | "tableMoveColumnRight"
  | "tableDuplicateColumn"
  | "tableDeleteColumn"
  | "tableSortAscending"
  | "tableSortDescending"
  | "tableAlignLeft"
  | "tableAlignCenter"
  | "tableAlignRight"
  | "tableDelete";

export type EditorCommand =
  | FormatCommand
  | TableCommand
  | "template"
  | "attachment"
  | "record"
  | "exportPdf"
  | "slides"
  | "search"
  | "replace"
  | "task"
  | "foldAll"
  | "unfoldAll"
  | "toggleFold"
  | "extract";

type EditorCommandsState = {
  pending: EditorCommand | null;
  request: (command: EditorCommand) => void;
  handled: () => void;
};

export const useEditorCommands = create<EditorCommandsState>((set) => ({
  pending: null,
  request: (command) => set({ pending: command }),
  handled: () => set({ pending: null }),
}));
