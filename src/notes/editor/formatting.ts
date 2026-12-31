import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import {
  EditorSelection,
  type ChangeSpec,
  type EditorState,
  type Line,
  type SelectionRange,
} from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { HIGHLIGHT, HIGHLIGHT_MARK } from "./highlights";

const MARKS = {
  bold: { text: "**", node: "StrongEmphasis" },
  italic: { text: "*", node: "Emphasis" },
  strikethrough: { text: "~~", node: "Strikethrough" },
  highlight: { text: HIGHLIGHT_MARK, node: null },
  code: { text: "`", node: "InlineCode" },
} as const;

export type InlineMark = keyof typeof MARKS;
export type HeadingLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type ListKind = "bullet" | "numbered";

type Span = { from: number; to: number };
type MarkedSpan = { opening: Span; closing: Span };

const QUOTES = String.raw`\s*(?:>\s*)*`;
const LIST_MARKER = String.raw`(?:[-*+]|\d+[.)])\s+(?:\[[^\]]\]\s+)?`;
const HEADING_MARKER = String.raw`#{1,6}(?:\s+|$)`;
const LINE_START = new RegExp(
  `^${QUOTES}(?:${LIST_MARKER})?(?:${HEADING_MARKER})?`,
);
const HEADING = new RegExp(
  `^(${QUOTES}(?:${LIST_MARKER})?)(${HEADING_MARKER})?`,
);
const LIST = new RegExp(`^(${QUOTES})(${LIST_MARKER})?`);
const URL_ALONE = /^https?:\/\/\S+$/;
const PARSE_MS = 100;

export function toggleMark(name: InlineMark) {
  return (view: EditorView): boolean => {
    const { state } = view;
    view.dispatch(
      state.changeByRange((range) => toggledRange(state, range, name)),
      { scrollIntoView: true, userEvent: "input" },
    );
    return true;
  };
}

export function setHeading(level: HeadingLevel) {
  return (view: EditorView): boolean => {
    const marker = level === 0 ? "" : `${"#".repeat(level)} `;
    const lines = writtenLines(view.state).map((line) => {
      const [, before = "", current = ""] = HEADING.exec(line.text) ?? [];
      return { at: line.from + before.length, current };
    });
    const already = lines.every(
      ({ current }) => current.trim() === marker.trim(),
    );
    return replaceMarkers(
      view,
      lines.map((line) => ({ ...line, next: already ? "" : marker })),
    );
  };
}

export function toggleList(kind: ListKind) {
  return (view: EditorView): boolean => {
    const lines = writtenLines(view.state).map((line) => {
      const [, before = "", current = ""] = LIST.exec(line.text) ?? [];
      return { at: line.from + before.length, before, current };
    });
    const isKind = kind === "bullet" ? /^[-*+]/ : /^\d/;
    const already = lines.every(({ current }) => isKind.test(current));
    const next = kind === "bullet" ? () => "- " : numbering();
    return replaceMarkers(
      view,
      lines.map((line) => ({
        ...line,
        next: already ? "" : next(line.before) + taskBoxOf(line.current),
      })),
    );
  };
}

export function toggleQuote(view: EditorView): boolean {
  const lines = selectedLines(view.state);
  const already = lines.every((line) => /^\s*>/.test(line.text));
  return replaceMarkers(
    view,
    lines.map((line) => {
      const current = already ? (/^\s*> ?/.exec(line.text)?.[0] ?? "") : "";
      return { at: line.from, current, next: already ? "" : "> " };
    }),
  );
}

export function insertLink(view: EditorView): boolean {
  const { from, to } = view.state.selection.main;
  const text = view.state.sliceDoc(from, to);
  const isAddress = URL_ALONE.test(text);
  const link = isAddress ? `[](${text})` : `[${text}]()`;
  view.dispatch({
    changes: { from, to, insert: link },
    selection: {
      anchor: isAddress || text === "" ? from + 1 : from + link.length - 1,
    },
    scrollIntoView: true,
    userEvent: "input",
  });
  return true;
}

function toggledRange(
  state: EditorState,
  range: SelectionRange,
  name: InlineMark,
): { changes: ChangeSpec; range: SelectionRange } {
  const ended = range.empty && spanEndingAt(state, range.head, name);
  if (ended) {
    return { changes: [], range: EditorSelection.cursor(ended.closing.to) };
  }
  const segments = segmentsOf(state, range, name);
  if (segments.length === 0) {
    return aroundCursor(state, writingPlace(state, range), MARKS[name].text);
  }
  const already = segments.every((segment) =>
    spansOn(state, segment, name).some((span) => encloses(span, segment)),
  );
  const changes = state.changes(
    segments.flatMap((segment) =>
      already ? unmarking(state, segment, name) : marking(state, segment, name),
    ),
  );
  const [first] = segments;
  return {
    changes,
    range: range.empty
      ? EditorSelection.cursor(
          changes.mapPos(range.head, range.head === first?.from ? 1 : -1),
        )
      : EditorSelection.range(
          changes.mapPos(Math.max(range.from, first?.from ?? 0), 1),
          changes.mapPos(Math.min(range.to, segments.at(-1)?.to ?? 0), -1),
        ),
  };
}

function unmarking(state: EditorState, segment: Span, name: InlineMark) {
  return spansOn(state, segment, name)
    .filter((span) => encloses(span, segment))
    .flatMap(({ opening, closing }) => [opening, closing]);
}

/** Marks a segment as one with the marked text it touches, so that marks never nest. */
function marking(state: EditorState, segment: Span, name: InlineMark) {
  const { text } = MARKS[name];
  const touched = spansOn(state, segment, name);
  const from = Math.min(segment.from, ...touched.map((s) => s.opening.from));
  const to = Math.max(segment.to, ...touched.map((s) => s.closing.to));
  return [
    { from, insert: text },
    ...touched.flatMap(({ opening, closing }) => [opening, closing]),
    { from: to, insert: text },
  ];
}

function encloses({ opening, closing }: MarkedSpan, { from, to }: Span) {
  return opening.from <= from && to <= closing.to;
}

/** The text to mark on each line, or the word under the cursor. */
function segmentsOf(
  state: EditorState,
  range: SelectionRange,
  name: InlineMark,
): Span[] {
  if (range.empty) {
    const at = writingPlace(state, range);
    const word = state.wordAt(at);
    const here = { from: at, to: at };
    return word ? [word] : spansOn(state, here, name).length > 0 ? [here] : [];
  }
  return linesOf(state, range).flatMap((line) => {
    const from = Math.max(range.from, textStart(line));
    const text = state.sliceDoc(
      from,
      Math.max(from, Math.min(range.to, line.to)),
    );
    const trimmed = text.trim();
    const begins = from + text.length - text.trimStart().length;
    return trimmed === ""
      ? []
      : [{ from: begins, to: begins + trimmed.length }];
  });
}

/** Where the text of a line starts, after its quotes, bullet and number signs. */
function textStart(line: Line): number {
  return line.from + (LINE_START.exec(line.text)?.[0].length ?? 0);
}

function writingPlace(state: EditorState, { head }: SelectionRange): number {
  return Math.max(head, textStart(state.doc.lineAt(head)));
}

function spanEndingAt(state: EditorState, at: number, name: InlineMark) {
  return spansOn(state, { from: at, to: at }, name).find(
    ({ closing }) => closing.from === at,
  );
}

/** The marked spans that overlap a segment. */
function spansOn(
  state: EditorState,
  segment: Span,
  name: InlineMark,
): MarkedSpan[] {
  const { node, text } = MARKS[name];
  const spans =
    node === null
      ? highlightsOn(state.doc.lineAt(segment.from), text.length)
      : nodesOn(state, segment, node);
  return spans.filter(({ opening, closing }) =>
    segment.from === segment.to
      ? opening.from < segment.from && segment.to < closing.to
      : opening.from < segment.to && segment.from < closing.to,
  );
}

function nodesOn(
  state: EditorState,
  { from, to }: Span,
  name: string,
): MarkedSpan[] {
  const spans: MarkedSpan[] = [];
  const tree = ensureSyntaxTree(state, to, PARSE_MS) ?? syntaxTree(state);
  tree.iterate({
    from,
    to,
    enter: ({ node }) => {
      if (node.name === name && node.firstChild && node.lastChild) {
        spans.push({
          opening: { from: node.firstChild.from, to: node.firstChild.to },
          closing: { from: node.lastChild.from, to: node.lastChild.to },
        });
      }
    },
  });
  return spans;
}

function highlightsOn(line: Line, length: number): MarkedSpan[] {
  return [...line.text.matchAll(HIGHLIGHT)].map((match) => {
    const from = line.from + match.index;
    const to = from + match[0].length;
    return {
      opening: { from, to: from + length },
      closing: { from: to - length, to },
    };
  });
}

function aroundCursor(state: EditorState, at: number, mark: string) {
  const isOpen = isWaitingForText(state, at, mark);
  return isOpen
    ? {
        changes: { from: at - mark.length, to: at + mark.length },
        range: EditorSelection.cursor(at - mark.length),
      }
    : {
        changes: { from: at, insert: mark + mark },
        range: EditorSelection.cursor(at + mark.length),
      };
}

/** `**|**` is empty bold and `***|***` is also italic, but bold alone is not. */
function isWaitingForText(state: EditorState, at: number, mark: string) {
  const { text, from } = state.doc.lineAt(at);
  const symbol = mark.charAt(0);
  const before = [...text.slice(0, at - from)].reverse();
  const after = [...text.slice(at - from)];
  const run = Math.min(...[before, after].map((side) => runOf(side, symbol)));
  return mark === "*" ? run % 2 === 1 : run >= mark.length;
}

function runOf(characters: string[], symbol: string): number {
  const end = characters.findIndex((character) => character !== symbol);
  return end < 0 ? characters.length : end;
}

function linesOf(state: EditorState, { from, to }: Span): Line[] {
  const first = state.doc.lineAt(from).number;
  const last = state.doc.lineAt(to).number;
  return Array.from({ length: last - first + 1 }, (_, index) =>
    state.doc.line(first + index),
  );
}

function selectedLines(state: EditorState): Line[] {
  const lines = state.selection.ranges.flatMap((range) =>
    linesOf(state, range),
  );
  return [...new Map(lines.map((line) => [line.number, line])).values()];
}

/** The selected lines without the blank ones, unless there is nothing else. */
function writtenLines(state: EditorState): Line[] {
  const lines = selectedLines(state);
  const written = lines.filter((line) => line.text.trim() !== "");
  return written.length > 0 ? written : lines.slice(0, 1);
}

function replaceMarkers(
  view: EditorView,
  markers: { at: number; current: string; next: string }[],
): boolean {
  const changes = view.state.changes(
    markers.map(({ at, current, next }) => ({
      from: at,
      to: at + current.length,
      insert: next,
    })),
  );
  view.dispatch({
    changes,
    selection: view.state.selection.map(changes, 1),
    scrollIntoView: true,
    userEvent: "input",
  });
  return true;
}

function taskBoxOf(marker: string): string {
  return /\[[^\]]\]\s+$/.exec(marker)?.[0] ?? "";
}

/** Numbers the items of each level, starting again under every new parent. */
function numbering(): (indent: string) => string {
  const counts = new Map<number, number>();
  return ({ length }) => {
    for (const level of counts.keys()) {
      if (level > length) {
        counts.delete(level);
      }
    }
    const count = (counts.get(length) ?? 0) + 1;
    counts.set(length, count);
    return `${count}. `;
  };
}
