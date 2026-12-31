import {
  Decoration,
  MatchDecorator,
  ViewPlugin,
  type DecorationSet,
  type EditorView,
  type ViewUpdate,
} from "@codemirror/view";
import { inCode } from "./tags";

export const HIGHLIGHT_MARK = "==";
export const HIGHLIGHT = /==(?=[^\s=])(?:(?!==).)*[^\s=]==/g;

const highlights = new MatchDecorator({
  regexp: HIGHLIGHT,
  decorate: (add, from, to, _match, view) => {
    if (!inCode(view.state, from)) {
      add(from, to, Decoration.mark({ class: "cm-highlight" }));
    }
  },
});

export const highlighter = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = highlights.createDeco(view);
    }

    update(update: ViewUpdate) {
      this.decorations = highlights.updateDeco(update, this.decorations);
    }
  },
  { decorations: (plugin) => plugin.decorations },
);
