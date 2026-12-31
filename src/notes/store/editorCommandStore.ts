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

export type EditorCommand =
  | FormatCommand
  | "template"
  | "attachment"
  | "record"
  | "exportPdf"
  | "slides"
  | "insertTable"
  | "tableAddRow"
  | "tableAddColumn"
  | "tableDeleteRow"
  | "tableDeleteColumn"
  | "tableAlignLeft"
  | "tableAlignCenter"
  | "tableAlignRight"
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
