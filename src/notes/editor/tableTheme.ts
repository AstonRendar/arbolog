import { EditorView } from "@codemirror/view";

const HANDLE = {
  position: "absolute",
  padding: "0",
  border: "none",
  borderRadius: "4px",
  background: "var(--border)",
  cursor: "grab",
  touchAction: "none",
  opacity: "0",
};

const EDGE = {
  position: "absolute",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0",
  border: "none",
  borderRadius: "4px",
  background: "var(--hover)",
  color: "var(--muted)",
  opacity: "0",
};

const DROP = "3px solid var(--accent)";

export const tableTheme = EditorView.theme({
  ".cm-table": {
    width: "fit-content",
    maxWidth: "calc(100% + 30px)",
    margin: "0 -16px 0 -14px",
    overflowX: "auto",
    whiteSpace: "normal",
    wordBreak: "normal",
  },
  ".cm-table-frame": {
    position: "relative",
    width: "fit-content",
    minWidth: "100%",
    padding: "14px 20px 20px",
    boxSizing: "border-box",
  },
  ".cm-table table": { borderCollapse: "collapse" },
  ".cm-table th, .cm-table td": {
    position: "relative",
    boxSizing: "border-box",
    padding: "0",
    border: "1px solid var(--border)",
    textAlign: "start",
    verticalAlign: "top",
    cursor: "text",
  },
  ".cm-table th": { background: "var(--sidebar)", fontWeight: "600" },
  ".cm-table-cell": {
    minHeight: "1.6em",
    padding: "5px 10px",
    overflowWrap: "break-word",
    unicodeBidi: "plaintext",
  },
  ".cm-table-cell:focus-within": {
    outline: "2px solid var(--accent)",
    outlineOffset: "-1px",
  },
  ".cm-table-row-handle": {
    ...HANDLE,
    insetBlock: "4px",
    left: "-14px",
    width: "8px",
  },
  ".cm-table-column-handle": {
    ...HANDLE,
    insetInline: "4px",
    top: "-12px",
    height: "8px",
  },
  ".cm-table tr:hover .cm-table-row-handle, .cm-table th:hover .cm-table-column-handle, .cm-table [data-row] .cm-table-row-handle, .cm-table [data-column] .cm-table-column-handle":
    { opacity: "1" },
  "@media (hover: hover)": {
    ".cm-table .cm-table-row-handle:hover, .cm-table .cm-table-column-handle:hover":
      { background: "var(--accent)" },
  },
  ".cm-table-add-column": {
    ...EDGE,
    insetBlock: "14px 20px",
    right: "3px",
    width: "14px",
  },
  ".cm-table-add-row": {
    ...EDGE,
    insetInline: "20px",
    bottom: "3px",
    height: "14px",
  },
  ".cm-table:hover .cm-table-frame > button, .cm-table:focus-within .cm-table-frame > button":
    {
      opacity: "1",
    },
  ".cm-table-frame > button:hover": {
    background: "var(--selected)",
    color: "var(--accent-text)",
  },
  ".cm-table [data-dragged]": { opacity: "0.5" },
  ".cm-table [data-drop=row-before]": { borderTop: DROP },
  ".cm-table [data-drop=row-after]": { borderBottom: DROP },
  ".cm-table [data-drop=column-before]": { borderInlineStart: DROP },
  ".cm-table [data-drop=column-after]": { borderInlineEnd: DROP },
  ".cm-table a": { color: "var(--accent-text)" },
  ".cm-table mark": { background: "var(--highlight)", color: "inherit" },
  ".cm-table code": {
    fontFamily: "var(--font-monospace)",
    fontSize: "0.88em",
  },
  ".cm-table .tag": { color: "var(--accent-text)" },
  ".cm-table img": { maxWidth: "100%", borderRadius: "var(--radius)" },
  ".cm-table .cm-cell-editor": {
    height: "auto",
    backgroundColor: "transparent",
    textAlign: "start",
  },
  ".cm-table .cm-cell-editor .cm-scroller": {
    fontFamily: "inherit",
    fontSize: "inherit",
    justifyContent: "start",
  },
  ".cm-table .cm-cell-editor .cm-content": {
    flex: "1 1 auto",
    padding: "0",
  },
  ".cm-table .cm-cell-editor .cm-line": { padding: "0" },
  "@media (pointer: coarse)": {
    ".cm-table-row-handle": { left: "-17px", width: "13px" },
    ".cm-table-column-handle": { top: "-14px", height: "13px" },
    ".cm-table-row-handle::after, .cm-table-column-handle::after": {
      content: '""',
      position: "absolute",
      inset: "-8px",
    },
  },
});
