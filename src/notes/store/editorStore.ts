import { createContext, useContext } from "react";
import { create, useStore, type StoreApi } from "zustand";
import { createStore } from "zustand/vanilla";
import type { NotePropertiesView } from "../../shared/bindings/NotePropertiesView";
import type { PropertyView } from "../../shared/bindings/PropertyView";
import { reportingErrors } from "../../shared/ui/notificationStore";
import { isBase } from "../bases/isBase";
import { notesGateway } from "../gateway/notesGateway";

export const AUTOSAVE_DELAY_MS = 600;

export type EditorMode = "edit" | "preview";

type EditorState = {
  path: string | null;
  saved: string;
  draft: string;
  mode: EditorMode;
  /** The properties of the draft and where its body starts, once read. */
  head: NotePropertiesView | null;
  /** The body line at the top of the note on screen, in the editor or the preview. */
  viewedLine: number;
  isDirty: () => boolean;
  load: (path: string) => Promise<void>;
  edit: (text: string) => void;
  viewLine: (line: number) => void;
  show: (mode: EditorMode) => void;
  readHead: () => Promise<void>;
  writeProperties: (properties: PropertyView[]) => Promise<void>;
  flush: () => Promise<void>;
  /** Lets go of the note without saving it, keeping the mode for the next one. */
  forget: () => void;
  /** Saves the note and lets go of it at once, without waiting for it to be saved. */
  leave: () => Promise<void>;
  reloadIfChanged: (paths: string[]) => Promise<void>;
  answerFlushRequest: (id: number) => Promise<void>;
  reset: () => void;
};

type Editor = StoreApi<EditorState>;

const editors = new Map<string, Editor>();
const useActiveEditor = create<{ key: string }>(() => ({ key: "" }));

/** The editor `useEditor` reads inside a pane; the active one outside any pane. */
export const EditorContext = createContext<string | null>(null);

export function editorFor(key: string): Editor {
  const existing = editors.get(key);
  if (existing) {
    return existing;
  }
  const editor = createEditor();
  editors.set(key, editor);
  return editor;
}

export function setActiveEditor(key: string) {
  useActiveEditor.setState({ key });
}

export function isActiveEditor(key: string | null): boolean {
  return key === null || useActiveEditor.getState().key === key;
}

/** Saves and drops the editors no pane shows any more. */
export async function keepEditors(keys: string[]) {
  for (const [key, editor] of [...editors]) {
    if (!keys.includes(key)) {
      editors.delete(key);
      await editor.getState().flush();
      editor.getState().reset();
    }
  }
}

/** Saves the files these editors no longer show and lets go of them. */
export async function leaveFiles(
  shown: { key: string; path: string | null }[],
) {
  await Promise.all(
    shown.map(async ({ key, path }) => {
      const editor = editors.get(key)?.getState();
      if (editor && editor.path !== path) {
        await editor.leave();
      }
    }),
  );
}

/** Lets go of notes that are about to be deleted, so nothing reads or saves them again. */
export function forgetNotes(deleted: (path: string) => boolean) {
  for (const editor of editors.values()) {
    const { path, forget } = editor.getState();
    if (path !== null && deleted(path)) {
      forget();
    }
  }
}

export async function flushEditors() {
  for (const editor of [...editors.values()]) {
    await editor.getState().flush();
  }
}

export async function reloadEditors(paths: string[]) {
  for (const editor of [...editors.values()]) {
    await editor.getState().reloadIfChanged(paths);
  }
}

export function resetEditors() {
  for (const editor of editors.values()) {
    editor.getState().reset();
  }
  editors.clear();
}

function activeEditor(): Editor {
  return editorFor(useActiveEditor.getState().key);
}

function showing(path: string, except: Editor): Editor[] {
  return [...editors.values()].filter(
    (editor) => editor !== except && editor.getState().path === path,
  );
}

function readFile(path: string): Promise<string> {
  return isBase(path)
    ? notesGateway.readBase(path)
    : notesGateway.readNote(path);
}

function saveFile(path: string, content: string) {
  return isBase(path)
    ? notesGateway.saveBase(path, content)
    : notesGateway.saveNote(path, content);
}

function createEditor(): Editor {
  let autosave: ReturnType<typeof setTimeout> | undefined;
  const cancelAutosave = () => {
    clearTimeout(autosave);
    autosave = undefined;
  };
  const editor: Editor = createStore<EditorState>((set, get) => ({
    path: null,
    saved: "",
    draft: "",
    mode: "edit",
    head: null,
    viewedLine: 1,
    isDirty: () => get().draft !== get().saved,
    load: async (path) => {
      await get().flush();
      const [sibling] = showing(path, editor);
      if (sibling) {
        const { saved, draft } = sibling.getState();
        set({ path, saved, draft, viewedLine: 1 });
        return;
      }
      const content = await readFile(path);
      set({ path, saved: content, draft: content, viewedLine: 1 });
    },
    edit: (text) => {
      set({ draft: text });
      const { path } = get();
      if (path !== null) {
        for (const sibling of showing(path, editor)) {
          sibling.setState({ draft: text });
        }
      }
      cancelAutosave();
      autosave = setTimeout(() => {
        void reportingErrors(() => get().flush());
      }, AUTOSAVE_DELAY_MS);
    },
    viewLine: (line) => {
      if (get().viewedLine !== line) {
        set({ viewedLine: line });
      }
    },
    show: (mode) => set({ mode }),
    readHead: async () => {
      const { draft } = get();
      const head = await notesGateway.readProperties(draft);
      if (get().draft === draft) {
        set({ head });
      }
    },
    writeProperties: async (properties) => {
      const { path, draft } = get();
      const content = await notesGateway.writeProperties(draft, properties);
      if (get().path === path) {
        get().edit(content);
      } else if (path !== null) {
        await notesGateway.saveNote(path, content);
      }
    },
    flush: async () => {
      cancelAutosave();
      const { path, draft } = get();
      if (path === null || !get().isDirty()) {
        return;
      }
      await saveFile(path, draft);
      for (const shown of [editor, ...showing(path, editor)]) {
        if (shown.getState().path === path) {
          shown.setState({ saved: draft });
        }
      }
    },
    forget: () => {
      cancelAutosave();
      set({ path: null, saved: "", draft: "", viewedLine: 1 });
    },
    leave: async () => {
      const saving = get().flush();
      get().forget();
      await saving;
    },
    reloadIfChanged: async (paths) => {
      const { path } = get();
      if (path === null || !paths.includes(path) || get().isDirty()) {
        return;
      }
      try {
        const content = await readFile(path);
        if (get().path === path && !get().isDirty()) {
          set({ saved: content, draft: content });
        }
      } catch (error) {
        if (get().path === path) {
          throw error;
        }
      }
    },
    answerFlushRequest: async (id) => {
      await reportingErrors(() => flushEditors());
      await notesGateway.acknowledgeFlush(id);
    },
    reset: () => {
      get().forget();
      set({ mode: "edit", head: null });
    },
  }));
  return editor;
}

function useEditorState<T>(selector: (state: EditorState) => T): T {
  const key = useContext(EditorContext);
  const active = useActiveEditor((state) => state.key);
  return useStore(editorFor(key ?? active), selector);
}

/** The editor of the pane it is used in, or of the active pane. */
export const useEditor = Object.assign(useEditorState, {
  getState: () => activeEditor().getState(),
  setState: (change: Partial<EditorState>) => activeEditor().setState(change),
  subscribe: (listener: (state: EditorState, previous: EditorState) => void) =>
    activeEditor().subscribe(listener),
});
