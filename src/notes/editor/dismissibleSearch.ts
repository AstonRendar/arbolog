import { closeSearchPanel, searchPanelOpen } from "@codemirror/search";
import { ViewPlugin, type EditorView } from "@codemirror/view";
import { useDismissals } from "../../shared/ui/dismissals";

/** Counts the search inside a note as something open over it. */
export const dismissibleSearch = ViewPlugin.fromClass(
  class {
    private closed: (() => void) | null = null;

    constructor(private readonly view: EditorView) {
      this.follow();
    }

    update() {
      this.follow();
    }

    destroy() {
      this.closed?.();
    }

    private follow() {
      const open = searchPanelOpen(this.view.state);
      if (open && this.closed === null) {
        this.closed = useDismissals
          .getState()
          .add(() => closeWithoutKeyboard(this.view));
      } else if (!open && this.closed !== null) {
        this.closed();
        this.closed = null;
      }
    }
  },
);

/** Closed from its own field, the search gives the focus to the note, which opens a phone's keyboard. */
function closeWithoutKeyboard(view: EditorView) {
  view.dom.querySelector<HTMLElement>(".cm-search :focus")?.blur();
  closeSearchPanel(view);
}
