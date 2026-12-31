import { openSearchPanel, search } from "@codemirror/search";
import { EditorView, showTooltip } from "@codemirror/view";
import { afterEach, describe, expect, it } from "vitest";
import { editorTheme } from "../notes/editor/editorTheme";

const COVERING_THE_NOTE = import.meta.glob<string>(
  [
    "./AppShell.module.css",
    "./SidePanel.module.css",
    "../shared/ui/Dialog.module.css",
    "../shared/ui/Palette.module.css",
  ],
  { query: "?raw", import: "default", eager: true },
);

describe("layers of the window", () => {
  let view: EditorView;

  afterEach(() => view.destroy());

  it.each([".cm-panels", ".cm-tooltip"])(
    "keep %s of the editor under the side bars and the dialogs",
    (part) => {
      // Arrange
      view = new EditorView({
        parent: document.body,
        extensions: [search({ top: true }), aTooltip(), editorTheme],
      });
      openSearchPanel(view);

      // Act
      const layer = layerOf(view.dom.querySelector(part));

      // Assert
      expect(layer).toBeGreaterThan(0);
      for (const [file, css] of Object.entries(COVERING_THE_NOTE)) {
        const layers = layersIn(css);
        expect(layers, file).not.toEqual([]);
        expect(layer, file).toBeLessThan(Math.min(...layers));
      }
    },
  );
});

function aTooltip() {
  return showTooltip.of({
    pos: 0,
    create: () => ({ dom: document.createElement("div") }),
  });
}

function layerOf(element: Element | null): number {
  return element === null ? NaN : Number(getComputedStyle(element).zIndex);
}

function layersIn(css: string): number[] {
  return [...css.matchAll(/z-index:\s*(\d+)/g)].map(([, layer]) =>
    Number(layer),
  );
}
