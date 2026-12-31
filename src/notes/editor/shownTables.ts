import { StateField, type EditorState } from "@codemirror/state";
import { tablesIn, type LocatedTable } from "./tables";

type Tables = { all: LocatedTable[]; shown: LocatedTable[] };

const CODE_INDENT = 4;
const NONE: LocatedTable[] = [];

/** The tables shown as a grid: all but the ones with something selected inside, such as a search match. */
export const shownTables = StateField.define<Tables>({
  create: (state) => {
    const all = gridsOf(state);
    return { all, shown: withoutSelected(state, all) };
  },
  update: (tables, transaction) => {
    if (!transaction.docChanged && !transaction.selection) {
      return tables;
    }
    const { state } = transaction;
    const all = transaction.docChanged ? gridsOf(state) : tables.all;
    const shown = withoutSelected(state, all);
    return all === tables.all && shown.length === tables.shown.length
      ? tables
      : { all, shown };
  },
});

export function tablesShown(state: EditorState): LocatedTable[] {
  return state.field(shownTables, false)?.shown ?? NONE;
}

function gridsOf(state: EditorState): LocatedTable[] {
  return tablesIn(state.doc).filter(
    ({ indent }) => indent.length < CODE_INDENT,
  );
}

function withoutSelected(state: EditorState, tables: LocatedTable[]) {
  const { from, to, empty } = state.selection.main;
  return empty
    ? tables
    : tables.filter((table) => from < table.from || to > table.to);
}
