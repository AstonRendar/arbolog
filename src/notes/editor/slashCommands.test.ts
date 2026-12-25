import { CompletionContext } from "@codemirror/autocomplete";
import { markdown } from "@codemirror/lang-markdown";
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { parsedState } from "../../shared/testing/parsedState";
import { completeSlash } from "./slashCommands";

function stateOf(doc: string) {
  return parsedState({ doc, extensions: [markdown()] });
}

describe("slash commands", () => {
  it("offers the commands after a slash and runs the chosen one without the slash", () => {
    // Arrange
    const ran: string[] = [];
    const commands = [
      { id: "a", label: "Insert template", run: () => ran.push("a") },
    ];
    const doc = "Idea /temp";
    const view = new EditorView({ state: stateOf(doc) });
    const result = completeSlash(
      new CompletionContext(view.state, doc.length, false),
      commands,
    );
    const option = result?.options[0];

    // Act
    if (option && typeof option.apply === "function") {
      option.apply(view, option, result.from, doc.length);
    }

    // Assert
    expect(result?.from).toBe(6);
    expect(view.state.doc.toString()).toBe("Idea ");
    expect(ran).toEqual(["a"]);
  });

  it("ignores slashes inside words, paths and code", () => {
    // Arrange
    const complete = (doc: string) =>
      completeSlash(new CompletionContext(stateOf(doc), doc.length, false), []);

    // Act
    const found = ["a/b", "`/cmd", "ver /usr/bin"].map(complete);

    // Assert
    expect(found).toEqual([null, null, null]);
  });
});
