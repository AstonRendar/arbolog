import { openSearchPanel, search } from "@codemirror/search";
import { EditorView } from "@codemirror/view";
import { afterEach, describe, expect, it } from "vitest";
import { editorTheme } from "./editorTheme";

describe("editor theme", () => {
  let view: EditorView;

  afterEach(() => view.destroy());

  it("hides the letter of the button that closes the search, which has its own icon", () => {
    // Arrange
    view = new EditorView({
      parent: document.body,
      extensions: [search({ top: true }), editorTheme],
    });

    // Act
    openSearchPanel(view);

    // Assert
    const close = view.dom.querySelector(".cm-search [name=close]");
    expect(close).toHaveTextContent("×");
    expect(close).toHaveStyle({ fontSize: "0" });
  });
});
