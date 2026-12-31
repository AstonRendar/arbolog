import { foldAll, toggleFold, unfoldAll } from "@codemirror/language";
import { openSearchPanel } from "@codemirror/search";
import type { EditorView } from "@codemirror/view";
import type {
  EditorCommand,
  FormatCommand,
  TableCommand,
} from "../store/editorCommandStore";
import {
  HEADING_FORMATS,
  INLINE_FORMATS,
  LIST_FORMATS,
  QUOTE_FORMAT,
} from "./formatActions";
import {
  insertLink,
  setHeading,
  toggleList,
  toggleMark,
  toggleQuote,
} from "./formatting";
import { cellEditorOf } from "./tableGrid";
import {
  alignTo,
  duplicateColumn,
  duplicateRow,
  insertColumn,
  insertRow,
  moveColumnBy,
  moveRowBy,
  removeColumn,
  removeRow,
  sortRows,
} from "./tableModel";
import { deleteTable, editTable, insertTable } from "./tables";
import { toggleTasks } from "./taskLists";

type Action = (editor: EditorView) => boolean;
type OwnCommand =
  "search" | "replace" | "foldAll" | "unfoldAll" | "toggleFold" | "task";

const CELL_COMMANDS = commandsOf(INLINE_FORMATS);
const LINE_COMMANDS = commandsOf([
  ...LIST_FORMATS,
  QUOTE_FORMAT,
  ...HEADING_FORMATS,
  { command: "task" },
]);

const ACTIONS: Record<OwnCommand | FormatCommand | TableCommand, Action> = {
  search: openSearchPanel,
  replace: openReplacePanel,
  foldAll,
  unfoldAll,
  toggleFold,
  task: focusing(toggleTasks),
  bold: focusing(toggleMark("bold")),
  italic: focusing(toggleMark("italic")),
  strikethrough: focusing(toggleMark("strikethrough")),
  highlight: focusing(toggleMark("highlight")),
  code: focusing(toggleMark("code")),
  link: focusing(insertLink),
  bulletList: focusing(toggleList("bullet")),
  numberedList: focusing(toggleList("numbered")),
  quote: focusing(toggleQuote),
  heading0: focusing(setHeading(0)),
  heading1: focusing(setHeading(1)),
  heading2: focusing(setHeading(2)),
  heading3: focusing(setHeading(3)),
  heading4: focusing(setHeading(4)),
  heading5: focusing(setHeading(5)),
  heading6: focusing(setHeading(6)),
  insertTable: focusing(insertTable),
  tableAddRowBefore: focusing(editTable(insertRow(0))),
  tableAddRow: focusing(editTable(insertRow(1))),
  tableMoveRowUp: focusing(editTable(moveRowBy(-1))),
  tableMoveRowDown: focusing(editTable(moveRowBy(1))),
  tableDuplicateRow: focusing(editTable(duplicateRow)),
  tableDeleteRow: focusing(editTable(removeRow)),
  tableAddColumnBefore: focusing(editTable(insertColumn(0))),
  tableAddColumn: focusing(editTable(insertColumn(1))),
  tableMoveColumnLeft: focusing(editTable(moveColumnBy(-1))),
  tableMoveColumnRight: focusing(editTable(moveColumnBy(1))),
  tableDuplicateColumn: focusing(editTable(duplicateColumn)),
  tableDeleteColumn: focusing(editTable(removeColumn)),
  tableSortAscending: focusing(editTable(sortRows("ascending"))),
  tableSortDescending: focusing(editTable(sortRows("descending"))),
  tableAlignLeft: focusing(editTable(alignTo("left"))),
  tableAlignCenter: focusing(editTable(alignTo("center"))),
  tableAlignRight: focusing(editTable(alignTo("right"))),
  tableDelete: focusing(deleteTable),
};

/** Runs a command in the note or in the cell being written, where only text can have format. */
export function runEditorAction(
  editor: EditorView,
  command: EditorCommand,
): boolean {
  if (!(command in ACTIONS)) {
    return false;
  }
  const cell = cellEditorOf(editor);
  if (cell && LINE_COMMANDS.has(command)) {
    cell.focus();
  } else {
    const place = cell && CELL_COMMANDS.has(command) ? cell : editor;
    ACTIONS[command as keyof typeof ACTIONS](place);
  }
  return true;
}

function commandsOf(actions: { command: EditorCommand }[]): Set<EditorCommand> {
  return new Set(actions.map(({ command }) => command));
}

function focusing(action: Action): Action {
  return (editor) => {
    editor.focus();
    return action(editor);
  };
}

function openReplacePanel(editor: EditorView): boolean {
  openSearchPanel(editor);
  editor.dom
    .querySelector<HTMLInputElement>(".cm-search [name=replace]")
    ?.focus();
  return true;
}
