import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { highlighter } from "./highlights";

describe("highlights", () => {
  it("paints the highlighted text, but not in code", () => {
    // Act
    const view = new EditorView({
      doc: "a ==key idea== and `==code==`, 1 == 1 == true",
      extensions: [markdown({ base: markdownLanguage }), highlighter],
    });

    // Assert
    expect(
      [...view.dom.querySelectorAll(".cm-highlight")].map(
        (mark) => mark.textContent,
      ),
    ).toEqual(["==key idea=="]);
  });
});
