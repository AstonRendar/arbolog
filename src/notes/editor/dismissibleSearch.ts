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
          .add(() => closeSearchPanel(this.view));
      } else if (!open && this.closed !== null) {
        this.closed();
        this.closed = null;
      }
    }
  },
);
