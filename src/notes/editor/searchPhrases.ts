const SEARCH_PHRASES: Record<string, string> = {
  Find: "find",
  Replace: "replace",
  next: "next",
  previous: "previous",
  all: "all",
  "match case": "matchCase",
  regexp: "regexp",
  "by word": "byWord",
  replace: "replaceOne",
  "replace all": "replaceAll",
  close: "close",
  "current match": "currentMatch",
  "on line": "onLine",
  "replaced $ matches": "replacedMatches",
  "replaced match on line $": "replacedOnLine",
  "Go to line": "goToLine",
  go: "go",
};

/** The texts of CodeMirror's search panel in the language of the app. */
export function searchPhrases(
  t: (key: string) => string,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(SEARCH_PHRASES).map(([phrase, key]) => [
      phrase,
      t(`editor.search.${key}`),
    ]),
  );
}
