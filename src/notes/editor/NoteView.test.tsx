import { EditorView } from "@codemirror/view";
import { useEditorCommands } from "../store/editorCommandStore";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "../../shared/i18n";
import { resetStores } from "../../shared/testing/resetStores";
import { useEditor } from "../store/editorStore";
import { useEditorSettings } from "../store/editorSettingsStore";
import { usePropertiesDisplay } from "../store/propertiesDisplayStore";
import { useReveal } from "../store/revealStore";
import { useSearch } from "../store/searchStore";
import { useVault } from "../store/vaultStore";
import type { NotePropertiesView } from "../../shared/bindings/NotePropertiesView";
import { NoteView } from "./NoteView";
import { followLink } from "../ui/followLink";

const HEAD = "---\ntipo: personaje\n---\n";
const SECTIONS_FOLDS = "arbolog:folds:/vaults/work:sections.md";
const NOTES: Record<string, string> = {
  "ideas.md": "# Ideas\n\nSee [[Plan]].",
  "ana.md": `${HEAD}Ana's story`,
  "broken.md": "---\n: [\n---\nbody",
  "tasks.md": `${HEAD}- [ ] Write\n- [x] Publish`,
  "tags.md": "Idea #saga/norte and `#code`",
  "sections.md": "# One\nfirst\n# Two\nsecond",
  "table.md": "Intro\n\n| a | b |\n| --- | --- |\n| one | two |",
  "long.md": "# Title\ntext\n".repeat(1000),
  "embeds.md": "Antes\n\n![[Viaje#Día 2]]\n",
  "plan (conflict 2026-12-07 1030).md": "Plan\nremoto",
  "viaje.md": "# Viaje\n## Día 1\nLlegada\n## Día 2\nExcursión a Ostia\n",
};

function bodyOf(content: string): string {
  return content.startsWith("---\n")
    ? content.slice(content.indexOf("---\n", 4) + 4)
    : content;
}

function readProperties(content: string): NotePropertiesView {
  if (content.startsWith("---\n: [")) {
    return { properties: [], bodyStart: 0, valid: false };
  }
  if (!content.startsWith("---\n")) {
    return { properties: [], bodyStart: 0, valid: true };
  }
  return {
    properties: [],
    bodyStart: content.length - bodyOf(content).length,
    valid: true,
  };
}

describe("NoteView", () => {
  let followed: string[];
  let insertions: Record<string, unknown>[];
  let created: Record<string, unknown>[];
  let saved: Record<string, unknown>[];

  beforeEach(() => {
    resetStores();
    followed = [];
    insertions = [];
    created = [];
    saved = [];
    mockIPC(
      (command, args) => {
        const values = (args ?? {}) as Record<string, unknown>;
        if (command === "notes_read_note") {
          return NOTES[values.path as string] ?? "plan";
        }
        if (command === "notes_read_properties") {
          return readProperties(values.content as string);
        }
        if (command === "notes_list_tags") {
          return [{ name: "saga", count: 1 }];
        }
        if (command === "notes_follow_link") {
          followed.push(values.target as string);
          return { path: "plan.md", created: false };
        }
        if (command === "notes_list_entries") {
          return [];
        }
        if (command === "notes_create_note") {
          created.push(values);
          return `${values.title as string}.md`;
        }
        if (command === "notes_write_link") {
          return `[${values.target as string}](${values.target as string})`;
        }
        if (command === "notes_save_note") {
          saved.push(values);
          return null;
        }
        if (command === "notes_resolve_links") {
          return (values.targets as string[]).map((target) => ({
            target,
            path: target === "Plan" ? "plan.md" : `${target.toLowerCase()}.md`,
          }));
        }
        if (command === "notes_save_attachment") {
          return { path: "map.png", link: "![[map.png]]" };
        }
        if (command === "notes_list_templates") {
          return ["Plantillas/Reunión.md", "Plantillas/Libro.md"];
        }
        if (command === "notes_insert_template") {
          const insertion = values.insertion as Record<string, unknown>;
          insertions.push(insertion);
          return {
            content: `Reunión\n${insertion.content as string}`,
            cursor: 8,
          };
        }
        return null;
      },
      { shouldMockEvents: true },
    );
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    cleanup();
    await new Promise((resolve) => setTimeout(resolve, 0));
    clearMocks();
  });

  it("shows the note title and rendered content in preview", async () => {
    // Arrange
    await renderNote("ideas.md");

    // Act
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));

    // Assert
    expect(
      screen.getByRole("heading", { level: 1, name: "ideas" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Ideas" }),
    ).toBeInTheDocument();
  });

  it("searches a tag clicked in the preview", async () => {
    // Arrange
    await renderNote("tags.md");
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));

    // Act
    await userEvent.click(screen.getByText("#saga/norte"));

    // Assert
    expect(useSearch.getState()).toMatchObject({
      open: true,
      query: "#saga/norte",
    });
  });

  it("follows a wikilink from the preview", async () => {
    // Arrange
    await renderNote("ideas.md");
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));

    // Act
    await userEvent.click(screen.getByRole("link", { name: "Plan" }));

    // Assert
    await waitFor(() => expect(useVault.getState().selected).toBe("plan.md"));
    expect(followed).toEqual(["Plan"]);
  });

  it("shows another note from its beginning in the preview", async () => {
    // Arrange
    await renderNote("ideas.md");
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));
    screen.getByRole("article").scrollTop = 500;

    // Act
    await useEditor.getState().load("sections.md");
    await screen.findByRole("heading", { name: "Two" });

    // Assert
    expect(screen.getByRole("article").scrollTop).toBe(0);
  });

  it("keeps the reading position while the note itself changes", async () => {
    // Arrange
    await renderNote("tasks.md");
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));
    screen.getByRole("article").scrollTop = 500;

    // Act
    await userEvent.click(screen.getAllByRole("checkbox")[0] as HTMLElement);
    await waitFor(() =>
      expect(useEditor.getState().draft).toContain("- [x] Write"),
    );

    // Assert
    expect(screen.getByRole("article").scrollTop).toBe(500);
  });

  it("previews a linked note while hovering it with the modifier key", async () => {
    // Arrange
    await renderNote("ideas.md");
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));
    const link = screen.getByRole("link", { name: "Plan" });

    // Act
    fireEvent.mouseOver(link, { ctrlKey: true });
    const popover = await screen.findByRole("dialog", { name: "plan.md" });
    fireEvent.keyDown(window, { key: "Escape" });

    // Assert
    expect(popover).toHaveTextContent("plan");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("extracts the selection to a new note and links it", async () => {
    // Arrange
    await renderNote("ideas.md");
    const content = document.querySelector(".cm-content") as HTMLElement;
    await waitFor(() => expect(content.textContent).toContain("See"));
    const view = EditorView.findFromDOM(content);
    view?.dispatch({ selection: { anchor: 9, head: 12 } });

    // Act
    useEditorCommands.getState().request("extract");
    await userEvent.type(
      await screen.findByRole("textbox", {
        name: "Extract current selection…",
      }),
      "Visto{Enter}",
    );

    // Assert
    await waitFor(() =>
      expect(useEditor.getState().draft).toBe(
        "# Ideas\n\n[Visto.md](Visto.md) [[Plan]].",
      ),
    );
    expect(created).toEqual([
      { folder: null, title: "Visto", from: "ideas.md" },
    ]);
    expect(saved).toContainEqual({ path: "Visto.md", content: "See" });
  });

  it("embeds the section of another note in the preview", async () => {
    // Arrange
    await renderNote("embeds.md");

    // Act
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));

    // Assert
    expect(await screen.findByText(/Excursión a Ostia/)).toBeInTheDocument();
    expect(screen.queryByText("Llegada")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Viaje › Día 2" }),
    ).toBeInTheDocument();
  });

  it("follows a link to a heading and reveals it", async () => {
    // Arrange
    await renderNote("sections.md");

    // Act
    followLink("#Two");

    // Assert
    await waitFor(() =>
      expect(useReveal.getState().request).toMatchObject({
        line: 3,
        heading: 1,
      }),
    );
    expect(useReveal.getState().pending).toBeNull();
  });

  it("formats the note from its toolbar", async () => {
    // Arrange
    await renderNote("sections.md");
    const toolbar = await screen.findByRole("toolbar", { name: "Formatting" });

    // Act
    await userEvent.click(
      within(toolbar).getByRole("button", { name: "Italic" }),
    );
    const italic = useEditor.getState().draft;
    await userEvent.click(
      within(toolbar).getByRole("button", { name: "Headings" }),
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Heading 2" }));

    // Assert
    expect(italic).toBe("# *One*\nfirst\n# Two\nsecond");
    expect(useEditor.getState().draft).toBe("## *One*\nfirst\n# Two\nsecond");
  });

  it("keeps the place in the note while the toolbar is pressed", async () => {
    // Arrange
    await renderNote("sections.md");
    const bold = await screen.findByRole("button", { name: "Bold" });

    // Act
    const taken = fireEvent.mouseDown(bold);

    // Assert
    expect(taken).toBe(false);
  });

  it("only shows the toolbar while editing", async () => {
    // Arrange
    await renderNote("sections.md");
    await screen.findByRole("toolbar");

    // Act
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));

    // Assert
    expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
  });

  it("starts editing instead of formatting a note that is being read", async () => {
    // Arrange
    await renderNote("sections.md");
    await userEvent.click(
      await screen.findByRole("button", { name: "Preview" }),
    );

    // Act
    act(() => useEditorCommands.getState().request("bold"));

    // Assert
    expect(await screen.findByRole("toolbar")).toBeInTheDocument();
    expect(useEditor.getState().draft).toBe("# One\nfirst\n# Two\nsecond");
    expect(useEditorCommands.getState().pending).toBeNull();
  });

  it("formats and inserts from the context menu", async () => {
    // Arrange
    await renderNote("sections.md");
    const content = await waitFor(() => {
      const found = document.querySelector(".cm-content");
      expect(found).not.toBeNull();
      return found as HTMLElement;
    });

    // Act
    fireEvent.contextMenu(content);
    await userEvent.click(screen.getByRole("menuitem", { name: "Paragraph" }));
    await userEvent.click(
      screen.getByRole("menuitem", { name: "Bullet list" }),
    );
    fireEvent.contextMenu(content);
    await userEvent.click(screen.getByRole("menuitem", { name: "Insert" }));
    await userEvent.click(
      screen.getByRole("menuitem", { name: "Insert template" }),
    );

    // Assert
    expect(useEditor.getState().draft).toBe("- # One\nfirst\n# Two\nsecond");
    expect(
      await screen.findByRole("dialog", { name: "Insert template" }),
    ).toBeInTheDocument();
  });

  it("checks tasks from the editor, its command and the preview", async () => {
    // Arrange
    await renderNote("tasks.md");
    const boxes = () =>
      Array.from(document.querySelectorAll<HTMLInputElement>("input.cm-task"));
    await waitFor(() => expect(boxes()).toHaveLength(2));
    const shown = boxes().map((box) => box.checked);

    // Act
    fireEvent.mouseDown(boxes()[0] as HTMLElement);
    const clicked = useEditor.getState().draft;
    act(() => useEditorCommands.getState().request("task"));
    const toggled = useEditor.getState().draft;
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));
    await userEvent.click(
      document.querySelectorAll<HTMLInputElement>(
        "input.task",
      )[1] as HTMLElement,
    );

    // Assert
    expect(shown).toEqual([false, true]);
    expect(clicked).toBe(`${HEAD}- [x] Write\n- [x] Publish`);
    expect(toggled).toBe(`${HEAD}- [ ] Write\n- [x] Publish`);
    expect(useEditor.getState().draft).toBe(
      `${HEAD}- [ ] Write\n- [ ] Publish`,
    );
  });

  it("highlights tags in the editor outside code", async () => {
    // Arrange
    await renderNote("tags.md");

    // Act
    const highlighted = await waitFor(() => {
      const found = Array.from(document.querySelectorAll(".cm-tag"));
      expect(found).not.toHaveLength(0);
      return found.map((tag) => tag.textContent);
    });

    // Assert
    expect(highlighted).toEqual(["#saga/norte"]);
  });

  it("folds sections from the gutter and remembers them for the note", async () => {
    // Arrange
    localStorage.clear();
    await renderNote("sections.md");
    const markers = () =>
      Array.from(
        document.querySelectorAll<HTMLElement>(
          '.cm-gutterElement:not([style*="hidden"]) .cm-fold-marker',
        ),
      );
    await waitFor(() => expect(markers()).toHaveLength(2));

    // Act
    fireEvent.click(markers()[0] as HTMLElement);
    const stored = localStorage.getItem(SECTIONS_FOLDS);
    cleanup();
    await renderNote("sections.md");

    // Assert
    expect(stored).toBe("[1]");
    await waitFor(() =>
      expect(document.querySelector(".cm-foldPlaceholder")).not.toBeNull(),
    );
    expect(document.querySelector(".cm-content")).not.toHaveTextContent(
      "first",
    );
    expect(document.querySelector(".cm-content")).toHaveTextContent("second");
  });

  it("keeps the folds remembered at the end of a long note when it is opened", async () => {
    // Arrange
    const key = "arbolog:folds:/vaults/work:long.md";
    localStorage.setItem(key, "[1,1999]");

    // Act
    await renderNote("long.md");
    await waitFor(() =>
      expect(document.querySelector(".cm-foldPlaceholder")).not.toBeNull(),
    );

    // Assert
    expect(localStorage.getItem(key)).toBe("[1,1999]");
  });

  it("remembers where a folded section is after adding lines above it", async () => {
    // Arrange
    localStorage.setItem(SECTIONS_FOLDS, "[3]");
    await renderNote("sections.md");

    // Act
    openEditor().dispatch({ changes: { from: 0, insert: "Intro\n\n" } });

    // Assert
    expect(localStorage.getItem(SECTIONS_FOLDS)).toBe("[5]");
  });

  it("forgets a folded section that is deleted", async () => {
    // Arrange
    localStorage.setItem(SECTIONS_FOLDS, "[1,3]");
    await renderNote("sections.md");
    const editor = openEditor();

    // Act
    editor.dispatch({
      changes: {
        from: editor.state.doc.line(2).to,
        to: editor.state.doc.length,
      },
    });

    // Assert
    expect(localStorage.getItem(SECTIONS_FOLDS)).toBe("[1]");
  });

  it("keeps a section folded when the note changes outside the editor", async () => {
    // Arrange
    localStorage.setItem(SECTIONS_FOLDS, "[3]");
    await renderNote("sections.md");

    // Act
    act(() =>
      useEditor
        .getState()
        .edit("# One\nfirst\nfrom another device\n# Two\nsecond"),
    );

    // Assert
    expect(document.querySelector(".cm-content")).toHaveTextContent(
      "from another device",
    );
    expect(document.querySelector(".cm-foldPlaceholder")).not.toBeNull();
    expect(localStorage.getItem(SECTIONS_FOLDS)).toBe("[4]");
  });

  it("opens notes in the editor by default", async () => {
    // Arrange
    await renderNote("ideas.md");

    // Act
    const editing = screen.getByRole("button", { name: "Edit" });

    // Assert
    expect(editing).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });

  it("leaves the properties to the side panel, reading and editing", async () => {
    // Arrange
    await renderNote("ana.md");

    // Act
    const editing = document.querySelector(".cm-content")?.textContent;
    const fieldsWhileEditing = screen.queryByRole("region", {
      name: "Properties",
    });
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));

    // Assert
    expect(editing).toBe("Ana's story");
    expect(fieldsWhileEditing).toBeNull();
    expect(screen.queryByRole("region", { name: "Properties" })).toBeNull();
    expect(screen.queryByText(/tipo: personaje/)).not.toBeInTheDocument();
    expect(screen.getByText("Ana's story")).toBeInTheDocument();
  });

  it("edits the body without touching the properties block", async () => {
    // Arrange
    await renderNote("ana.md");
    const editor = EditorView.findFromDOM(
      document.querySelector(".cm-editor") as HTMLElement,
    );

    // Act
    editor?.dispatch({ changes: { from: 0, insert: "Now, " } });

    // Assert
    expect(useEditor.getState().draft).toBe(`${HEAD}Now, Ana's story`);
  });

  it("edits the properties as YAML in source mode and hides them when reading", async () => {
    // Arrange
    usePropertiesDisplay.setState({ display: "source" });
    await renderNote("ana.md");

    // Act
    const editing = document.querySelector(".cm-content")?.textContent;
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));

    // Assert
    expect(editing).toContain("tipo: personaje");
    expect(editing).toContain("Ana's story");
    expect(screen.queryByText(/tipo: personaje/)).not.toBeInTheDocument();
    expect(screen.getByText("Ana's story")).toBeInTheDocument();
  });

  it("warns about a malformed properties block and keeps it as text", async () => {
    // Arrange
    await renderNote("broken.md");

    // Act
    const alert = screen.getByRole("alert");

    // Assert
    expect(alert).toHaveTextContent("not valid YAML");
    expect(document.querySelector(".cm-content")?.textContent).toContain(": [");
  });

  it("inserts a template at the cursor and places the cursor after it", async () => {
    // Arrange
    await renderNote("ideas.md");

    // Act
    await userEvent.click(
      screen.getByRole("button", { name: "Insert template" }),
    );
    await userEvent.type(
      screen.getByRole("combobox", { name: "Insert template" }),
      "reu",
    );
    const offered = screen
      .getAllByRole("option")
      .map((option) => option.textContent);
    await userEvent.click(screen.getByRole("option", { name: /Reunión/ }));

    // Assert
    expect(offered).toEqual(["ReuniónPlantillas/Reunión.md"]);
    await waitFor(() =>
      expect(useEditor.getState().draft).toBe(
        "Reunión\n# Ideas\n\nSee [[Plan]].",
      ),
    );
    expect(insertions).toEqual([
      expect.objectContaining({
        template: "Plantillas/Reunión.md",
        note: "ideas.md",
        content: "# Ideas\n\nSee [[Plan]].",
        at: 0,
      }),
    ]);
    expect(useReveal.getState().request).toMatchObject({ offset: 8 });
    expect(document.querySelector(".cm-content")?.textContent).toContain(
      "Reunión",
    );
  });

  it("offers to merge a conflict copy into its note", async () => {
    // Arrange
    useVault.setState({
      entries: [
        { path: "plan.md", kind: "note" },
        { path: "plan (conflict 2026-12-07 1030).md", kind: "note" },
      ],
    });
    await renderNote("plan (conflict 2026-12-07 1030).md");

    // Act
    await userEvent.click(
      screen.getByRole("button", { name: "Compare and merge" }),
    );

    // Assert
    expect(screen.getByRole("status")).toHaveTextContent(
      "Conflict copy of “plan”.",
    );
    expect(
      await screen.findByRole("dialog", { name: "Merge conflict copy" }),
    ).toBeInTheDocument();
  });

  it("follows the spellcheck and Vim settings of the vault", async () => {
    // Arrange
    await renderNote("ideas.md");
    const content = document.querySelector(".cm-content") as HTMLElement;

    // Act
    useEditorSettings.setState({ spellcheck: false, vimMode: true });

    // Assert
    await waitFor(() =>
      expect(document.querySelector(".cm-vimMode")).not.toBeNull(),
    );
    expect(content).toHaveAttribute("spellcheck", "false");
  });

  it("hides the syntax of the lines not being edited until live preview is off", async () => {
    // Arrange
    await renderNote("ideas.md");
    const content = document.querySelector(".cm-content") as HTMLElement;
    const livePreview = content.textContent;

    // Act
    useEditorSettings.setState({ livePreview: false });

    // Assert
    expect(livePreview).toContain("# Ideas");
    expect(livePreview).toContain("See Plan.");
    await waitFor(() => expect(content).toHaveTextContent("See [[Plan]]."));
  });

  it("changes a table from the menu of a cell", async () => {
    // Arrange
    await renderNote("table.md");
    fireEvent.contextMenu(cell("one"));
    const offered = screen
      .getAllByRole("menuitem")
      .map((item) => item.textContent);

    // Act
    await choose("Column", "Duplicate column");
    fireEvent.contextMenu(cell("two"));
    await choose("Row", "Add row before");

    // Assert
    expect(offered).toEqual([
      "Paste",
      "Format",
      "Insert",
      "Row",
      "Column",
      "Delete table",
    ]);
    expect(rows()).toEqual([
      ["a", "a", "b"],
      ["", "", ""],
      ["one", "one", "two"],
    ]);
  });

  it("writes in the cell what is asked while it is being written", async () => {
    // Arrange
    await renderNote("table.md");
    vi.spyOn(EditorView.prototype, "posAtCoords").mockReturnValue(null);
    fireEvent.mouseDown(cell("one"));
    const { request } = useEditorCommands.getState();

    // Act
    act(() => request("bold"));
    act(() => request("heading1"));
    fireEvent.paste(cell("**one**"), {
      clipboardData: {
        files: [new File(["x"], "map.png", { type: "image/png" })],
        getData: () => "",
      },
    });

    // Assert
    await waitFor(() =>
      expect(useEditor.getState().draft).toContain("| **one![[map.png]]** |"),
    );
  });

  it("suggests tags once while a cell is being written", async () => {
    // Arrange
    await renderNote("table.md");
    fireEvent.mouseDown(cell("one"));
    const editor = EditorView.findFromDOM(
      document.querySelector(".cm-table .cm-content") as HTMLElement,
    ) as EditorView;

    // Act
    act(() =>
      editor.dispatch({
        changes: { from: 0, to: 3, insert: "#sa" },
        selection: { anchor: 3 },
        userEvent: "input.type",
      }),
    );
    await screen.findByRole("option", { name: "saga" });
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Assert
    expect(screen.getAllByRole("option")).toHaveLength(1);
  });

  it("inserts a template after the table that is being written", async () => {
    // Arrange
    await renderNote("table.md");
    fireEvent.mouseDown(cell("one"));

    // Act
    act(() => useEditorCommands.getState().request("template"));
    await userEvent.click(
      await screen.findByRole("option", { name: /Reunión/ }),
    );

    // Assert
    await waitFor(() => expect(insertions).toHaveLength(1));
    const { content, at } = insertions[0] as { content: string; at: number };
    expect(content.slice(0, at)).toBe(`${NOTES["table.md"]}\n\n`);
  });

  it("shows tables as text without live preview", async () => {
    // Arrange
    await renderNote("table.md");
    const grid = rows();

    // Act
    useEditorSettings.setState({ livePreview: false });

    // Assert
    expect(grid).toHaveLength(2);
    await waitFor(() =>
      expect(document.querySelector(".cm-content")).toHaveTextContent(
        "| one | two |",
      ),
    );
    expect(rows()).toEqual([]);
  });

  function rows() {
    return [...document.querySelectorAll(".cm-table tr")].map((row) =>
      [...row.querySelectorAll(".cm-table-cell")].map(
        (content) => content.textContent,
      ),
    );
  }

  function cell(text: string) {
    const found = [...document.querySelectorAll(".cm-table-cell")].find(
      (content) => content.textContent === text,
    );
    return (found?.querySelector(".cm-content") ?? found) as HTMLElement;
  }

  async function choose(submenu: string, item: string) {
    await userEvent.click(screen.getByRole("menuitem", { name: submenu }));
    await userEvent.click(screen.getByRole("menuitem", { name: item }));
  }

  function openEditor(): EditorView {
    return EditorView.findFromDOM(
      document.querySelector<HTMLElement>(".cm-content") as HTMLElement,
    ) as EditorView;
  }

  async function renderNote(path: string) {
    const i18n = await createI18n("en");
    useVault.setState({
      vault: { path: "/vaults/work", name: "work" },
      selected: path,
    });
    await useEditor.getState().load(path);
    render(
      <I18nextProvider i18n={i18n}>
        <NoteView />
      </I18nextProvider>,
    );
    await waitFor(() =>
      expect(document.querySelector(".cm-content")).not.toBeNull(),
    );
  }
});
