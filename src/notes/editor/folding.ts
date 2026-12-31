import {
  codeFolding,
  foldable,
  foldedRanges,
  foldEffect,
  foldGutter,
  foldKeymap,
  forceParsing,
} from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import { EditorView, keymap, type ViewUpdate } from "@codemirror/view";
import { iconMarkup } from "../../shared/ui/icons";

const PARSE_BUDGET_MS = 200;

function marker(open: boolean): HTMLElement {
  const element = document.createElement("span");
  element.className = "cm-fold-marker";
  element.innerHTML = iconMarkup(open ? "chevronDown" : "chevronRight");
  return element;
}

export const folding = [
  codeFolding({ placeholderText: "…" }),
  foldGutter({ markerDOM: marker }),
  keymap.of(foldKeymap),
];

export function foldedLines(state: EditorState): number[] {
  const lines: number[] = [];
  foldedRanges(state).between(0, state.doc.length, (from) => {
    lines.push(state.doc.lineAt(from).number);
  });
  return lines;
}

export function foldsMoved(update: ViewUpdate): boolean {
  const before = foldedLines(update.startState);
  const after = foldedLines(update.state);
  return (
    before.length !== after.length ||
    before.some((line, index) => line !== after[index])
  );
}

export function restoreFolds(view: EditorView, lines: number[]): void {
  if (!forceParsing(view, view.state.doc.length, PARSE_BUDGET_MS)) {
    return;
  }
  const { state } = view;
  const effects = lines
    .filter((number) => number <= state.doc.lines)
    .flatMap((number) => {
      const line = state.doc.line(number);
      const range = foldable(state, line.from, line.to);
      return range ? [foldEffect.of(range)] : [];
    });
  if (effects.length > 0) {
    view.dispatch({ effects });
  }
}
