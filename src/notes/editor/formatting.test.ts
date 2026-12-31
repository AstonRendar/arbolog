import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { EditorSelection, EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import {
  insertLink,
  setHeading,
  toggleList,
  toggleMark,
  toggleQuote,
} from "./formatting";

type Action = (view: EditorView) => boolean;

describe("formatting", () => {
  it.each([
    ["bold", "a «word» here", "a **«word»** here"],
    ["italic", "a «word» here", "a *«word»* here"],
    ["strikethrough", "a «word» here", "a ~~«word»~~ here"],
    ["highlight", "a «word» here", "a ==«word»== here"],
    ["code", "a «word» here", "a `«word»` here"],
  ] as const)(
    "marks and unmarks the selection as %s",
    (mark, plain, marked) => {
      // Act
      const once = after(toggleMark(mark), plain);
      const twice = after(toggleMark(mark), marked);

      // Assert
      expect(once).toBe(marked);
      expect(twice).toBe(plain);
    },
  );

  it.each([
    ["the word under the cursor", "a wo|rd here", "a **wo|rd** here"],
    ["a word from its start", "a |word here", "a **|word** here"],
    ["the word after the number signs", "|# word", "|# **word**"],
    ["nothing yet, after the bullet", "|- ", "- **|**"],
    ["nothing yet, ready to type", "a | here", "a **|** here"],
    ["what was just asked for, away", "a **|** here", "a | here"],
    ["without the spaces around", "a« word »here", "a **«word»** here"],
    ["with the marks selected", "a «**word**» here", "a «word» here"],
    ["the whole phrase from inside", "**one t|wo**", "one t|wo"],
    ["what is half marked", "**one «two** three»", "**one «two three»**"],
    ["what has marked words inside", "«a **b** c»", "**«a b c»**"],
    ["an italic word too", "*«word»*", "***«word»***"],
    ["only itself off", "***«word»***", "*«word»*"],
  ])("makes bold %s", (_case, before, expected) => {
    // Act
    const text = after(toggleMark("bold"), before);

    // Assert
    expect(text).toBe(expected);
  });

  it("leaves the bold text when it ends, to go on writing", () => {
    // Act
    const text = after(toggleMark("bold"), "a **word|**");

    // Assert
    expect(text).toBe("a **word**|");
  });

  it("marks each line on its own, after its bullet or its number signs", () => {
    // Act
    const text = after(
      toggleMark("bold"),
      "«# Title\n\n- [ ] task\n> 1. quoted»",
    );

    // Assert
    expect(plain(text)).toBe("# **Title**\n\n- [ ] **task**\n> 1. **quoted**");
  });

  it.each([
    ["sets", 2, "ti|tle", "## ti|tle"],
    ["changes", 1, "### ti|tle", "# ti|tle"],
    ["takes away the same", 2, "## ti|tle", "ti|tle"],
    ["takes away any", 0, "#### ti|tle", "ti|tle"],
    ["starts", 1, "|", "# |"],
    ["keeps the bullet of", 3, "- it|em", "- ### it|em"],
  ] as const)("%s a heading", (_case, level, before, expected) => {
    // Act
    const text = after(setHeading(level), before);

    // Assert
    expect(text).toBe(expected);
  });

  it.each([
    ["bullet", "«one\n\ntwo»", "- one\n\n- two"],
    ["numbered", "«one\ntwo»", "1. one\n2. two"],
    ["bullet", "«1. one\n2. two»", "- one\n- two"],
    ["numbered", "«- [x] one\n- two»", "1. [x] one\n2. two"],
    ["numbered", "«- a\n  - b\n  - c\n- d»", "1. a\n  1. b\n  2. c\n2. d"],
    ["bullet", "«- one\n- [ ] two»", "one\ntwo"],
    ["bullet", "> on|e", "> - one"],
    ["numbered", "|", "1. "],
  ] as const)("makes a %s list of %j", (kind, before, expected) => {
    // Act
    const text = after(toggleList(kind), before);

    // Assert
    expect(plain(text)).toBe(expected);
  });

  it.each([
    ["«one\n\ntwo»", "> one\n> \n> two"],
    ["«> one\n> > two»", "one\n> two"],
    ["«> one\ntwo»", "> > one\n> two"],
  ])("quotes and unquotes %j", (before, expected) => {
    // Act
    const text = after(toggleQuote, before);

    // Assert
    expect(plain(text)).toBe(expected);
  });

  it.each([
    ["see «this»", "see [this](|)"],
    ["see |", "see [|]()"],
    ["see «https://example.com/a»", "see [|](https://example.com/a)"],
  ])("writes a link from %j", (before, expected) => {
    // Act
    const text = after(insertLink, before);

    // Assert
    expect(text).toBe(expected);
  });
});

/** Runs an action on a text whose cursor is `|` or whose selection is between `«` and `»`. */
function after(action: Action, marked: string): string {
  const cursor = marked.indexOf("|");
  const from = cursor < 0 ? marked.indexOf("«") : cursor;
  const to = cursor < 0 ? marked.indexOf("»") - 1 : cursor;
  const view = new EditorView({
    state: EditorState.create({
      doc: plain(marked),
      selection: EditorSelection.range(from, to),
      extensions: markdown({ base: markdownLanguage }),
    }),
  });
  action(view);
  const text = view.state.doc.toString();
  const { main } = view.state.selection;
  return main.empty
    ? `${text.slice(0, main.from)}|${text.slice(main.from)}`
    : `${text.slice(0, main.from)}«${text.slice(main.from, main.to)}»${text.slice(main.to)}`;
}

function plain(marked: string): string {
  return marked.replace(/[|«»]/g, "");
}
