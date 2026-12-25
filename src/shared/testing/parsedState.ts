import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState, type EditorStateConfig } from "@codemirror/state";

const PARSE_BUDGET_MS = 5000;

export function parsedState(config: EditorStateConfig): EditorState {
  const state = EditorState.create(config);
  ensureSyntaxTree(state, state.doc.length, PARSE_BUDGET_MS);
  return state.update({}).state;
}
