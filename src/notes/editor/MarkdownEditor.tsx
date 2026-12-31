import { autocompletion, closeBrackets } from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { yamlFrontmatter } from "@codemirror/lang-yaml";
import {
  foldAll,
  HighlightStyle,
  syntaxHighlighting,
  toggleFold,
  unfoldAll,
} from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { openSearchPanel, search, searchKeymap } from "@codemirror/search";
import { Compartment, EditorState, Prec } from "@codemirror/state";
import {
  Decoration,
  drawSelection,
  EditorView,
  keymap,
  MatchDecorator,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { useContext, useEffect, useRef, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { imageEmbedsIn } from "../images/imageFiles";
import { useAttachmentQueue } from "../store/attachmentQueueStore";
import { useEditorCommands } from "../store/editorCommandStore";
import { useEditorSettings } from "../store/editorSettingsStore";
import { useReveal, type RevealRequest } from "../store/revealStore";
import { imagePreview, setImageUrls } from "./imageWidgets";
import { notesGateway } from "../gateway/notesGateway";
import { EditorContext, isActiveEditor, useEditor } from "../store/editorStore";
import { useHotkeys } from "../store/hotkeyStore";
import { useHoverPreview } from "../store/hoverPreviewStore";
import { useSlashCommands } from "../store/slashCommandStore";
import { reportingErrors } from "../../shared/ui/notificationStore";
import styles from "./NoteView.module.css";
import { foldedLines, folding, foldsMoved, restoreFolds } from "./folding";
import {
  insertLink,
  setHeading,
  toggleList,
  toggleMark,
  toggleQuote,
} from "./formatting";
import { highlighter } from "./highlights";
import { completeSlash } from "./slashCommands";
import { completeTag, tagAt, tagHighlighter } from "./tags";
import {
  addColumn,
  addRow,
  alignColumn,
  deleteColumn,
  deleteRow,
  insertTable,
  nextCell,
  previousCell,
} from "./tables";
import { taskLists, toggleTasks } from "./taskLists";
import { changeBetween } from "./textChange";
import {
  completeNote,
  completeSubpath,
  WIKILINK,
  wikilinkAt,
  wikilinkReferenceAt,
} from "./wikilinks";
import type { LinkTarget } from "../ui/followLink";
import { livePreview } from "./livePreview";
import { editorTheme } from "./editorTheme";
import { searchPhrases } from "./searchPhrases";

export type EditorMenuRequest = {
  x: number;
  y: number;
  image: string | null;
  selection: string;
  replaceSelection: (text: string) => void;
  insertFiles: (files: File[]) => void;
};

type MarkdownEditorProps = {
  value: string;
  notes: string[];
  files: string[];
  tags: string[];
  imageUrls: Record<string, string | null>;
  filePicker: RefObject<HTMLInputElement | null>;
  onChange: (text: string) => void;
  onFollow: (target: string, where: LinkTarget) => void;
  onTag: (tag: string) => void;
  onImageTargets: (targets: string[]) => void;
  onAttach: (file: File) => Promise<string | null>;
  onCursor?: (at: number) => void;
  onViewedLine?: (line: number) => void;
  onMenu?: (request: EditorMenuRequest) => void;
  folds?: number[];
  onFolds?: (lines: number[]) => void;
  onExtract?: (selection: Selection) => void;
};

export type Selection = { from: number; to: number; text: string };

export function MarkdownEditor({
  value,
  notes,
  files,
  tags,
  imageUrls,
  filePicker,
  onChange,
  onFollow,
  onTag,
  onImageTargets,
  onAttach,
  onCursor,
  onViewedLine,
  onMenu,
  folds = [],
  onFolds,
  onExtract,
}: MarkdownEditorProps) {
  const { t, i18n } = useTranslation();
  const editorKey = useContext(EditorContext);
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const phrases = useRef(new Compartment());
  const spelling = useRef(new Compartment());
  const keys = useRef(new Compartment());
  const preview = useRef(new Compartment());
  const spellcheck = useEditorSettings((state) => state.spellcheck);
  const vimMode = useEditorSettings((state) => state.vimMode);
  const livePreviewOn = useEditorSettings((state) => state.livePreview);
  const initialPhrases = useRef(searchPhrases(t));
  const initialValue = useRef(value);
  const initialFolds = useRef(folds);
  const latest = useRef({
    notes,
    files,
    tags,
    onChange,
    onFollow,
    onTag,
    onImageTargets,
    onAttach,
    onCursor,
    onViewedLine,
    onMenu,
    onFolds,
    onExtract,
  });

  useEffect(() => {
    latest.current = {
      notes,
      files,
      tags,
      onChange,
      onFollow,
      onTag,
      onImageTargets,
      onAttach,
      onCursor,
      onViewedLine,
      onMenu,
      onFolds,
      onExtract,
    };
  });

  useEffect(() => {
    if (!host.current) {
      return;
    }
    view.current = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: initialValue.current,
        extensions: [
          Prec.highest(keys.current.of([])),
          Prec.high(
            EditorView.domEventHandlers({
              keydown: (event) => useHotkeys.getState().press(event),
            }),
          ),
          history(),
          drawSelection(),
          closeBrackets(),
          EditorView.lineWrapping,
          yamlFrontmatter({
            content: markdown({
              base: markdownLanguage,
              codeLanguages: languages,
            }),
          }),
          syntaxHighlighting(markdownStyle),
          autocompletion({
            icons: false,
            override: [
              (context) =>
                completeNote(
                  context,
                  writeLink,
                  latest.current.notes,
                  latest.current.files,
                ),
              (context) => completeSubpath(context, readLinked, writeLinked),
              (context) => completeTag(context, latest.current.tags),
              (context) =>
                completeSlash(context, useSlashCommands.getState().commands),
            ],
          }),
          search({ top: true }),
          phrases.current.of(EditorState.phrases.of(initialPhrases.current)),
          spelling.current.of([]),
          keymap.of([
            { key: "Tab", run: nextCell },
            { key: "Shift-Tab", run: previousCell },
            ...defaultKeymap,
            ...historyKeymap,
            ...searchKeymap.filter(({ key }) => key !== "Mod-f"),
            indentWithTab,
          ]),
          preview.current.of([]),
          wikilinkHighlighter,
          tagHighlighter,
          highlighter,
          imagePreview,
          taskLists,
          folding,
          editorTheme,
          EditorView.perLineTextDirection.of(true),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              const text = update.state.doc.toString();
              latest.current.onChange(text);
              latest.current.onImageTargets(imageTargets(text));
            }
            if (update.docChanged || update.selectionSet) {
              latest.current.onCursor?.(update.state.selection.main.head);
            }
            if (foldsMoved(update)) {
              latest.current.onFolds?.(foldedLines(update.state));
            }
          }),
          EditorView.domEventHandlers({
            mousedown: (event, editor) =>
              followOnModifierClick(event, editor, latest.current),
            mousemove: (event, editor) => previewLinkUnder(event, editor),
            mouseleave: () => useHoverPreview.getState().leave(),
            contextmenu: (event, editor) =>
              openMenu(event, editor, latest.current),
            paste: (event, editor) =>
              attachFiles(
                [...(event.clipboardData?.files ?? [])],
                editor,
                editor.state.selection.main.head,
                latest.current.onAttach,
              ),
            drop: (event, editor) =>
              attachFiles(
                [...(event.dataTransfer?.files ?? [])],
                editor,
                editor.posAtCoords({ x: event.clientX, y: event.clientY }) ??
                  editor.state.selection.main.head,
                latest.current.onAttach,
              ),
          }),
        ],
      }),
    });
    latest.current.onImageTargets(imageTargets(initialValue.current));
    restoreFolds(view.current, initialFolds.current);
    const editor = view.current;
    const reportViewedLine = () =>
      latest.current.onViewedLine?.(topLine(editor));
    editor.scrollDOM.addEventListener("scroll", reportViewedLine, {
      passive: true,
    });
    reportViewedLine();
    return () => {
      editor.scrollDOM.removeEventListener("scroll", reportViewedLine);
      editor.destroy();
    };
  }, []);

  useEffect(() => {
    view.current?.dispatch({ effects: setImageUrls.of(imageUrls) });
  }, [imageUrls]);

  useEffect(() => {
    view.current?.dispatch({
      effects: spelling.current.reconfigure(
        EditorView.contentAttributes.of({ spellcheck: String(spellcheck) }),
      ),
    });
  }, [spellcheck]);

  useEffect(() => {
    view.current?.dispatch({
      effects: preview.current.reconfigure(livePreviewOn ? livePreview : []),
    });
  }, [livePreviewOn]);

  useEffect(() => {
    let current = true;
    void reportingErrors(async () => {
      const extension = vimMode
        ? (await import("@replit/codemirror-vim")).vim()
        : [];
      if (current) {
        view.current?.dispatch({
          effects: keys.current.reconfigure(extension),
        });
      }
    });
    return () => {
      current = false;
    };
  }, [vimMode]);

  useEffect(() => {
    view.current?.dispatch({
      effects: phrases.current.reconfigure(
        EditorState.phrases.of(searchPhrases(t)),
      ),
    });
  }, [i18n.language, t]);

  useEffect(() => {
    const run = (pending: string | null) => {
      const editor = view.current;
      if (!isActiveEditor(editorKey)) {
        return;
      }
      if (editor && pending === "extract") {
        useEditorCommands.getState().handled();
        const { from, to } = editor.state.selection.main;
        if (from < to) {
          latest.current.onExtract?.({
            from,
            to,
            text: editor.state.sliceDoc(from, to),
          });
        }
        return;
      }
      if (!editor || !pending || !(pending in EDITOR_ACTIONS)) {
        return;
      }
      useEditorCommands.getState().handled();
      EDITOR_ACTIONS[pending as keyof typeof EDITOR_ACTIONS](editor);
    };
    run(useEditorCommands.getState().pending);
    return useEditorCommands.subscribe(({ pending }) => run(pending));
  }, [editorKey]);

  useEffect(() => {
    const insertQueued = () => {
      const editor = view.current;
      if (editor && useAttachmentQueue.getState().files.length > 0) {
        attachFiles(
          useAttachmentQueue.getState().take(),
          editor,
          editor.state.selection.main.head,
          latest.current.onAttach,
        );
      }
    };
    insertQueued();
    return useAttachmentQueue.subscribe(insertQueued);
  }, []);

  useEffect(() => {
    const picker = filePicker.current;
    if (!picker) {
      return;
    }
    const insertPicked = () => {
      const editor = view.current;
      if (editor && picker.files) {
        attachFiles(
          [...picker.files],
          editor,
          editor.state.selection.main.head,
          latest.current.onAttach,
        );
      }
      picker.value = "";
    };
    picker.addEventListener("change", insertPicked);
    return () => picker.removeEventListener("change", insertPicked);
  }, [filePicker]);

  useEffect(() => {
    const editor = view.current;
    if (!editor) {
      return;
    }
    const shown = editor.state.doc.toString();
    const wanted = editor.state.toText(value).toString();
    if (shown !== wanted) {
      editor.dispatch({ changes: changeBetween(shown, wanted) });
    }
  }, [value]);

  const reveal = useReveal((state) => state.request);
  useEffect(() => {
    const editor = view.current;
    if (!editor || reveal === null) {
      return;
    }
    const at = revealedPosition(editor, reveal);
    if (at === null) {
      return;
    }
    editor.dispatch({
      selection: { anchor: at },
      effects: EditorView.scrollIntoView(at, { y: "start", yMargin: 16 }),
    });
    editor.focus();
  }, [reveal]);

  return <div ref={host} className={styles.editor} />;
}

const VIEWED_LINE_MARGIN_PX = 32;

function topLine(editor: EditorView): number {
  const block = editor.lineBlockAtHeight(
    editor.scrollDOM.scrollTop + VIEWED_LINE_MARGIN_PX,
  );
  return editor.state.doc.lineAt(block.from).number;
}

function revealedPosition(editor: EditorView, reveal: RevealRequest) {
  const { doc } = editor.state;
  if (reveal.offset !== null) {
    return Math.min(reveal.offset, doc.length);
  }
  return reveal.line > doc.lines ? null : doc.line(reveal.line).from;
}

function imageTargets(text: string): string[] {
  return text
    .split("\n")
    .flatMap((line) => imageEmbedsIn(line).map((embed) => embed.target));
}

function attachFiles(
  files: File[],
  editor: EditorView,
  position: number,
  onAttach: (file: File) => Promise<string | null>,
): boolean {
  if (files.length === 0) {
    return false;
  }
  void (async () => {
    let at = position;
    for (const file of files) {
      const link = await onAttach(file);
      if (link !== null) {
        const text = `${link}\n`;
        editor.dispatch({ changes: { from: at, insert: text } });
        at += text.length;
      }
    }
  })();
  return true;
}

function openMenu(
  event: MouseEvent,
  editor: EditorView,
  handlers: {
    onMenu?: (request: EditorMenuRequest) => void;
    onAttach: (file: File) => Promise<string | null>;
  },
): boolean {
  const { onMenu } = handlers;
  if (!onMenu || window.matchMedia?.("(pointer: coarse)").matches) {
    return false;
  }
  event.preventDefault();
  const image =
    event.target instanceof Element
      ? (event.target.closest<HTMLElement>(".cm-image")?.dataset.target ?? null)
      : null;
  moveCursorTo(event, editor);
  const { from, to } = editor.state.selection.main;
  onMenu({
    x: event.clientX,
    y: event.clientY,
    image,
    selection: editor.state.sliceDoc(from, to),
    replaceSelection: (text) => {
      editor.dispatch(editor.state.replaceSelection(text));
      editor.focus();
    },
    insertFiles: (files) =>
      void attachFiles(
        files,
        editor,
        editor.state.selection.main.head,
        handlers.onAttach,
      ),
  });
  return true;
}

/** The menu is about the place that was pressed, unless it is part of the selection. */
function moveCursorTo(event: MouseEvent, editor: EditorView) {
  const at = editor.posAtCoords({ x: event.clientX, y: event.clientY });
  const { from, to } = editor.state.selection.main;
  if (at !== null && (at < from || at > to)) {
    editor.dispatch({ selection: { anchor: at } });
  }
}

function writeLink(target: string, embed: boolean): Promise<string> {
  return notesGateway.writeLink(useEditor.getState().path ?? "", target, embed);
}

async function readLinked(target: string): Promise<string | null> {
  if (target === "") {
    return useEditor.getState().draft;
  }
  const [resolved] = await notesGateway.resolveLinks(
    [target],
    useEditor.getState().path,
  );
  return resolved?.path ? notesGateway.readNote(resolved.path) : null;
}

async function writeLinked(target: string, content: string) {
  const [resolved] = await notesGateway.resolveLinks(
    [target],
    useEditor.getState().path,
  );
  const path = resolved?.path;
  if (path) {
    await reportingErrors(() => notesGateway.saveNote(path, content));
  }
}

function previewLinkUnder(event: MouseEvent, editor: EditorView): boolean {
  const position = editor.posAtCoords({ x: event.clientX, y: event.clientY });
  const line = position === null ? null : editor.state.doc.lineAt(position);
  const target =
    line === null || position === null
      ? null
      : wikilinkAt(line.text, position - line.from);
  if (target !== null && (event.metaKey || event.ctrlKey)) {
    useHoverPreview.getState().show(target, event.clientX, event.clientY);
  } else if (target === null) {
    useHoverPreview.getState().leave();
  }
  return false;
}

function followOnModifierClick(
  event: MouseEvent,
  editor: EditorView,
  handlers: {
    onFollow: (target: string, where: LinkTarget) => void;
    onTag: (tag: string) => void;
  },
): boolean {
  if (!(event.metaKey || event.ctrlKey)) {
    return false;
  }
  const position = editor.posAtCoords({ x: event.clientX, y: event.clientY });
  if (position === null) {
    return false;
  }
  const line = editor.state.doc.lineAt(position);
  const target = wikilinkReferenceAt(line.text, position - line.from);
  const tag = target === null ? tagAt(editor.state, position) : null;
  if (target !== null) {
    handlers.onFollow(
      target,
      event.altKey ? "split" : event.shiftKey ? "tab" : "here",
    );
  } else if (tag !== null) {
    handlers.onTag(tag);
  } else {
    return false;
  }
  event.preventDefault();
  return true;
}

const wikilinkDecorator = new MatchDecorator({
  regexp: WIKILINK,
  decoration: Decoration.mark({ class: "cm-wikilink" }),
});

const wikilinkHighlighter = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(editor: EditorView) {
      this.decorations = wikilinkDecorator.createDeco(editor);
    }
    update(update: ViewUpdate) {
      this.decorations = wikilinkDecorator.updateDeco(update, this.decorations);
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

const markdownStyle = HighlightStyle.define([
  { tag: tags.heading1, fontSize: "1.6em", fontWeight: "700" },
  { tag: tags.heading2, fontSize: "1.35em", fontWeight: "700" },
  { tag: tags.heading3, fontSize: "1.15em", fontWeight: "700" },
  { tag: [tags.heading4, tags.heading5, tags.heading6], fontWeight: "700" },
  { tag: tags.strong, fontWeight: "700" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  { tag: [tags.link, tags.url], color: "var(--accent-text)" },
  { tag: tags.monospace, fontFamily: "var(--font-monospace)" },
  { tag: tags.quote, color: "var(--muted)", fontStyle: "italic" },
  { tag: [tags.processingInstruction, tags.meta], color: "var(--muted)" },
]);

const EDITOR_ACTIONS = {
  search: openSearchPanel,
  replace: openReplacePanel,
  foldAll,
  unfoldAll,
  toggleFold,
  task: focusing(toggleTasks),
  bold: focusing(toggleMark("bold")),
  italic: focusing(toggleMark("italic")),
  strikethrough: focusing(toggleMark("strikethrough")),
  highlight: focusing(toggleMark("highlight")),
  code: focusing(toggleMark("code")),
  link: focusing(insertLink),
  bulletList: focusing(toggleList("bullet")),
  numberedList: focusing(toggleList("numbered")),
  quote: focusing(toggleQuote),
  heading0: focusing(setHeading(0)),
  heading1: focusing(setHeading(1)),
  heading2: focusing(setHeading(2)),
  heading3: focusing(setHeading(3)),
  heading4: focusing(setHeading(4)),
  heading5: focusing(setHeading(5)),
  heading6: focusing(setHeading(6)),
  insertTable: focusing(insertTable),
  tableAddRow: addRow,
  tableAddColumn: addColumn,
  tableDeleteRow: deleteRow,
  tableDeleteColumn: deleteColumn,
  tableAlignLeft: alignColumn("left"),
  tableAlignCenter: alignColumn("center"),
  tableAlignRight: alignColumn("right"),
};

function focusing(action: (editor: EditorView) => boolean) {
  return (editor: EditorView) => {
    editor.focus();
    return action(editor);
  };
}

function openReplacePanel(editor: EditorView): boolean {
  openSearchPanel(editor);
  editor.dom
    .querySelector<HTMLInputElement>(".cm-search [name=replace]")
    ?.focus();
  return true;
}
