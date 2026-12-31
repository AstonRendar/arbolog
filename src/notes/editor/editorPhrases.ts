const PHRASES: Record<string, string> = {
  Find: "search.find",
  Replace: "search.replace",
  next: "search.next",
  previous: "search.previous",
  all: "search.all",
  "match case": "search.matchCase",
  regexp: "search.regexp",
  "by word": "search.byWord",
  replace: "search.replaceOne",
  "replace all": "search.replaceAll",
  close: "search.close",
  "current match": "search.currentMatch",
  "on line": "search.onLine",
  "replaced $ matches": "search.replacedMatches",
  "replaced match on line $": "search.replacedOnLine",
  "Go to line": "search.goToLine",
  go: "search.go",
  "Row options": "table.rowOptions",
  "Column options": "table.columnOptions",
  "Add row": "table.newRow",
  "Add column": "table.newColumn",
};

/** The texts of CodeMirror's search panel and of tables in the language of the app. */
export function editorPhrases(
  t: (key: string) => string,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(PHRASES).map(([phrase, key]) => [
      phrase,
      t(`editor.${key}`),
    ]),
  );
}
