import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import { yaml } from "@codemirror/lang-yaml";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { search, searchKeymap } from "@codemirror/search";
import { EditorState } from "@codemirror/state";
import {
  drawSelection,
  EditorView,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { reportingErrors } from "../../shared/ui/notificationStore";
import { editorTheme } from "../editor/editorTheme";
import { searchPhrases } from "../editor/searchPhrases";
import { useEditor } from "../store/editorStore";
import styles from "./BaseView.module.css";

/** The text of a `.base` file in the editor of its pane, which saves it like a note. */
export function BaseFileEditor({ path }: { path: string }) {
  const load = useEditor((state) => state.load);
  const leave = useEditor((state) => state.leave);
  const loaded = useEditor((state) => state.path === path);
  const draft = useEditor((state) => state.draft);
  const edit = useEditor((state) => state.edit);

  useEffect(() => {
    void reportingErrors(() => load(path));
    return () => void reportingErrors(leave);
  }, [load, leave, path]);

  return loaded ? (
    <YamlEditor
      label={path.slice(path.lastIndexOf("/") + 1)}
      value={draft}
      onChange={edit}
    />
  ) : (
    <div aria-busy="true" />
  );
}

type YamlEditorProps = {
  label: string;
  value: string;
  onChange: (text: string) => void;
};

function YamlEditor({ label, value, onChange }: YamlEditorProps) {
  const { t } = useTranslation();
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const initial = useRef({ label, value, phrases: searchPhrases(t) });
  const latest = useRef(onChange);

  useEffect(() => {
    latest.current = onChange;
  });

  useEffect(() => {
    if (!host.current) {
      return;
    }
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: initial.current.value,
        extensions: [
          lineNumbers(),
          history(),
          drawSelection(),
          EditorView.lineWrapping,
          yaml(),
          syntaxHighlighting(yamlStyle),
          search({ top: true }),
          EditorState.phrases.of(initial.current.phrases),
          keymap.of([
            ...defaultKeymap,
            ...historyKeymap,
            ...searchKeymap,
            indentWithTab,
          ]),
          yamlTheme,
          editorTheme,
          EditorView.contentAttributes.of({
            "aria-label": initial.current.label,
            spellcheck: "false",
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              latest.current(update.state.doc.toString());
            }
          }),
        ],
      }),
    });
    view.current = editor;
    return () => editor.destroy();
  }, []);

  useEffect(() => {
    const editor = view.current;
    if (editor && editor.state.doc.toString() !== value) {
      editor.dispatch({
        changes: { from: 0, to: editor.state.doc.length, insert: value },
      });
    }
  }, [value]);

  return <div ref={host} className={styles.file} />;
}

const yamlStyle = HighlightStyle.define([
  { tag: tags.definition(tags.propertyName), color: "var(--accent-text)" },
  { tag: [tags.comment, tags.punctuation], color: "var(--muted)" },
]);

const yamlTheme = EditorView.theme({
  ".cm-scroller": {
    fontFamily: "var(--font-monospace)",
    justifyContent: "flex-start",
  },
  ".cm-content": { flex: "1 1 auto", padding: "16px 16px 40vh 8px" },
});
