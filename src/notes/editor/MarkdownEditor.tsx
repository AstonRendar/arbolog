import {
  autocompletion,
  closeBrackets,
  type CompletionContext,
  type CompletionSource,
} from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { yamlFrontmatter } from "@codemirror/lang-yaml";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { search, searchKeymap } from "@codemirror/search";
import {
  Compartment,
  EditorState,
  Prec,
  type Extension,
} from "@codemirror/state";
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
import {
  useEditorCommands,
  type EditorCommand,
} from "../store/editorCommandStore";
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
import { dismissibleSearch } from "./dismissibleSearch";
import { foldedLines, folding, foldsMoved, restoreFolds } from "./folding";
import { runEditorAction } from "./editorActions";
import { highlighter } from "./highlights";
import { completeSlash } from "./slashCommands";
import { completeTag, tagAt, tagHighlighter } from "./tags";
import {
  cellEditorOf,
  enterCellOf,
  pasteCells,
  tableGrids,
  type TablePart,
} from "./tableGrid";
import { tablesShown } from "./shownTables";
import { nextCell, previousCell } from "./tables";
import { taskLists } from "./taskLists";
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
import { editorPhrases } from "./editorPhrases";

export type EditorMenuRequest = {
  x: number;
  y: number;
  image: string | null;
  /** What part of a table it is about, if it is about one. */
  table: TablePart | null;
  selection: string;
  replaceSelection: (text: string) => void;
  paste: (clipboard: Pick<DataTransfer, "getData">) => void;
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
  const grids = useRef<Extension>([]);
  const spellcheck = useEditorSettings((state) => state.spellcheck);
  const vimMode = useEditorSettings((state) => state.vimMode);
  const livePreviewOn = useEditorSettings((state) => state.livePreview);
  const initialPhrases = useRef(editorPhrases(t));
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
    const completions: CompletionSource[] = [
      (context) =>
        completeNote(
          context,
          writeLink,
          latest.current.notes,
          latest.current.files,
        ),
      (context) => completeTag(context, latest.current.tags),
      (context) => completeSlash(context, useSlashCommands.getState().commands),
    ];
    view.current = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: initialValue.current,
        extensions: [
          Prec.highest(keys.current.of([])),
          appHotkeys,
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
          completion(
            [
              (context: CompletionContext) =>
                completeSubpath(context, readLinked, writeLinked),
              ...completions,
            ].map(outsideTables),
          ),
          search({ top: true }),
          dismissibleSearch,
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
    grids.current = tableGrids({
      writing: cellWriting(completions),
      follow: (target, where) => latest.current.onFollow(target, where),
      searchTag: (tag) => latest.current.onTag(tag),
      preview: (target, x, y) =>
        target === null
          ? useHoverPreview.getState().leave()
          : useHoverPreview.getState().show(target, x, y),
      menu: (x, y, table) => showMenu({ x, y, table }, editor, latest.current),
      attach: (files) => attachToCell(files, editor, latest.current.onAttach),
    });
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
      effects: preview.current.reconfigure(
        livePreviewOn ? [livePreview, grids.current] : [],
      ),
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
        EditorState.phrases.of(editorPhrases(t)),
      ),
    });
  }, [i18n.language, t]);

  useEffect(() => {
    const run = (pending: EditorCommand | null) => {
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
      if (editor && pending && runEditorAction(editor, pending)) {
        useEditorCommands.getState().handled();
      }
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
  if (cellEditorOf(editor)) {
    attachToCell(files, editor, onAttach);
    return true;
  }
  void (async () => {
    let at = position;
    for (const file of files) {
      const link = await onAttach(file);
      if (link !== null) {
        const transaction = editor.state.update({
          changes: { from: at, insert: `${link}\n` },
          userEvent: "input",
        });
        editor.dispatch(transaction);
        at = transaction.changes.mapPos(at, 1);
      }
    }
  })();
  return true;
}

/** Embeds files in the cell being written once they are saved, or in the note if it was left. */
function attachToCell(
  files: File[],
  editor: EditorView,
  onAttach: (file: File) => Promise<string | null>,
) {
  void (async () => {
    for (const file of files) {
      const link = await onAttach(file);
      if (link !== null) {
        const place = cellEditorOf(editor) ?? editor;
        place.dispatch(place.state.replaceSelection(link));
      }
    }
  })();
}

type MenuHandlers = {
  onMenu?: (request: EditorMenuRequest) => void;
  onAttach: (file: File) => Promise<string | null>;
};

function openMenu(
  event: MouseEvent,
  editor: EditorView,
  handlers: MenuHandlers,
): boolean {
  if (!handlers.onMenu || window.matchMedia?.("(pointer: coarse)").matches) {
    return false;
  }
  event.preventDefault();
  const pressed = event.target instanceof Element ? event.target : null;
  const image =
    pressed?.closest<HTMLElement>(".cm-image")?.dataset.target ?? null;
  const inTable = pressed !== null && enterCellOf(editor, pressed);
  moveCursorTo(event, (inTable && cellEditorOf(editor)) || editor);
  showMenu(
    {
      x: event.clientX,
      y: event.clientY,
      image,
      table: inTable ? "cell" : null,
    },
    editor,
    handlers,
  );
  return true;
}

function showMenu(
  request: Pick<EditorMenuRequest, "x" | "y" | "table"> & {
    image?: string | null;
  },
  editor: EditorView,
  { onMenu, onAttach }: MenuHandlers,
) {
  const writing = () => cellEditorOf(editor) ?? editor;
  const { state } = writing();
  const { from, to } = state.selection.main;
  const replaceSelection = (text: string) => {
    const place = writing();
    place.dispatch(place.state.replaceSelection(text));
    place.focus();
  };
  onMenu?.({
    image: null,
    ...request,
    selection: state.sliceDoc(from, to),
    replaceSelection,
    paste: (clipboard) => {
      if (!pasteCells(editor, clipboard)) {
        replaceSelection(clipboard.getData("text/plain"));
      }
    },
    insertFiles: (files) =>
      void attachFiles(files, editor, state.selection.main.head, onAttach),
  });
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

const appHotkeys = Prec.high(
  EditorView.domEventHandlers({
    keydown: (event) => useHotkeys.getState().press(event),
  }),
);

/** The cells of the tables shown as a grid have their own suggestions. */
function outsideTables(source: CompletionSource): CompletionSource {
  return (context) =>
    tablesShown(context.state).some(
      ({ from, to }) => from <= context.pos && context.pos <= to,
    )
      ? null
      : source(context);
}

function completion(sources: CompletionSource[]): Extension {
  return autocompletion({ icons: false, override: sources });
}

/** What the cells of tables share with the note: they hold text, but no other blocks. */
function cellWriting(completions: CompletionSource[]): Extension {
  return [
    appHotkeys,
    drawSelection(),
    closeBrackets(),
    markdown({
      base: markdownLanguage,
      extensions: { remove: BLOCKS },
      addKeymap: false,
    }),
    syntaxHighlighting(markdownStyle),
    completion([
      (context) =>
        context.matchBefore(OWN_SUBPATH)
          ? null
          : completeSubpath(context, readLinked, writeLinked),
      ...completions,
    ]),
    keymap.of(defaultKeymap),
    wikilinkHighlighter,
    tagHighlighter,
    highlighter,
    editorTheme,
    EditorView.perLineTextDirection.of(true),
    EditorView.contentAttributes.of(() => ({
      spellcheck: String(useEditorSettings.getState().spellcheck),
    })),
  ];
}

const OWN_SUBPATH = /\[\[#[^\]\n|]*$/;
const BLOCKS = [
  "ATXHeading",
  "SetextHeading",
  "FencedCode",
  "IndentedCode",
  "Blockquote",
  "BulletList",
  "OrderedList",
  "HorizontalRule",
  "HTMLBlock",
  "LinkReference",
  "Table",
];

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
