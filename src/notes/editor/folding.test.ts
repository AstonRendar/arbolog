import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { afterEach, describe, expect, it, vi } from "vitest";
import { changesFolds, foldedLines, folding, restoreFolds } from "./folding";

const LINES_PER_SECTION = 4;

describe("folding", () => {
  afterEach(() => vi.restoreAllMocks());

  it("restores the folds of a long note from its beginning to its end", () => {
    // Arrange
    const lines = [headingLine(1), headingLine(200), headingLine(400)];
    const view = viewOf(noteWithSections(400));

    // Act
    restoreFolds(view, lines);

    // Assert
    expect(foldedLines(view.state)).toEqual(lines);
  });

  it("ignores lines that are gone or no longer fold", () => {
    // Arrange
    const view = viewOf(noteWithSections(2));

    // Act
    restoreFolds(view, [headingLine(1) + 1, headingLine(2), 900]);

    // Assert
    expect(foldedLines(view.state)).toEqual([headingLine(2)]);
  });

  it("changes no folds when the note takes too long to read", () => {
    // Arrange
    let changes = 0;
    const view = viewOf(noteWithSections(400), () => (changes += 1));
    givenEveryLookAtTheClockTakesASecond();

    // Act
    restoreFolds(view, [headingLine(1), headingLine(400)]);

    // Assert
    expect(changes).toBe(0);
  });
});

function givenEveryLookAtTheClockTakesASecond(): void {
  let now = 0;
  vi.spyOn(Date, "now").mockImplementation(() => (now += 1000));
}

function viewOf(doc: string, onFolds: () => void = () => {}): EditorView {
  return new EditorView({
    state: EditorState.create({
      doc,
      extensions: [
        markdown({ base: markdownLanguage }),
        folding,
        EditorView.updateListener.of((update) => {
          if (update.transactions.some(changesFolds)) {
            onFolds();
          }
        }),
      ],
    }),
  });
}

function noteWithSections(count: number): string {
  return Array.from(
    { length: count },
    (_, index) => `## Section ${index + 1}\n\nSome **bold** text.\n\n`,
  ).join("");
}

function headingLine(section: number): number {
  return (section - 1) * LINES_PER_SECTION + 1;
}
