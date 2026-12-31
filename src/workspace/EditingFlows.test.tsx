import { EditorView } from "@codemirror/view";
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
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useFilesAndLinks } from "../notes/store/filesAndLinksStore";
import type { CommandHotkeysView } from "../shared/bindings/CommandHotkeysView";
import { createI18n } from "../shared/i18n";
import { resetStores } from "../shared/testing/resetStores";
import { Workspace } from "./Workspace";

describe("editing the notes of a vault from opening it to what is saved", () => {
  let disk: Record<string, string>;
  let hotkeys: CommandHotkeysView[];

  beforeEach(() => {
    resetStores();
    localStorage.clear();
    disk = { "ideas.md": "Ideas" };
    hotkeys = [];
    mockIPC(
      (command, args) =>
        respond(command, (args ?? {}) as Record<string, unknown>),
      { shouldMockEvents: true },
    );
  });

  afterEach(async () => {
    cleanup();
    await new Promise((resolve) => setTimeout(resolve, 0));
    clearMocks();
  });

  it("keeps a section folded after writing above it and coming back to the note", async () => {
    // Arrange
    disk["sections.md"] = "# One\nfirst\n# Two\nsecond";
    await openVault();
    await openNote("sections");
    await waitFor(() => expect(foldMarkers()).toHaveLength(2));
    fireEvent.click(foldMarkers()[0] as HTMLElement);

    // Act
    write("Intro\n\n", 0);
    await openNote("ideas");
    await openNote("sections");

    // Assert
    expect(disk["sections.md"]).toBe("Intro\n\n# One\nfirst\n# Two\nsecond");
    await waitFor(() =>
      expect(document.querySelector(".cm-foldPlaceholder")).not.toBeNull(),
    );
    expect(document.querySelector(".cm-content")).toHaveTextContent("second");
    expect(document.querySelector(".cm-content")).not.toHaveTextContent(
      "first",
    );
  });

  it("changes a hotkey in the settings, runs it in a note and finds it on coming back", async () => {
    // Arrange
    await openVault();
    await openNote("ideas");

    // Act
    const settings = await openSettings("Hotkeys");
    await userEvent.click(
      within(settings).getByRole("button", {
        name: "Change Ctrl+G of “Open graph view”",
      }),
    );
    await userEvent.keyboard("{Control>}j{/Control}");
    await userEvent.click(
      within(settings).getByRole("tab", { name: "Editor" }),
    );
    await userEvent.click(
      within(settings).getByRole("button", { name: "Close" }),
    );
    act(() => editor()?.focus());
    await userEvent.keyboard("{Control>}j{/Control}");
    const graph = await screen.findByRole("dialog", { name: "Graph view" });
    cleanup();
    resetStores();
    await openVault();
    const reopened = await openSettings("Hotkeys");

    // Assert
    expect(graph).toBeInstanceOf(HTMLElement);
    expect(disk["ideas.md"]).toBe("Ideas");
    expect(
      await within(reopened).findByRole("button", {
        name: "Change Ctrl+J of “Open graph view”",
      }),
    ).toBeInTheDocument();
  });

  it("formats a note from the toolbar and a hotkey and saves it as Markdown", async () => {
    // Arrange
    disk["plan.md"] = "Trip\nBuy tickets";
    await openVault();
    await openNote("plan");
    const toolbar = screen.getByRole("toolbar", { name: "Formatting" });

    // Act
    select(0, 4);
    await userEvent.click(
      within(toolbar).getByRole("button", { name: "Headings" }),
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Heading 2" }));
    select(8, 11);
    act(() => editor()?.focus());
    await userEvent.keyboard("{Control>}b{/Control}");
    await userEvent.click(
      within(toolbar).getByRole("button", { name: "Bullet list" }),
    );
    await openNote("ideas");
    await openNote("plan");
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));

    // Assert
    expect(disk["plan.md"]).toBe("## Trip\n- **Buy** tickets");
    expect(
      await screen.findByRole("heading", { level: 2, name: "Trip" }),
    ).toBeInTheDocument();
    expect(document.querySelector("li strong")).toHaveTextContent("Buy");
  });

  it("writes a table cell by cell, sorts it and finds it on coming back", async () => {
    // Arrange
    disk["trips.md"] = "Trips";
    await openVault();
    await openNote("trips");

    // Act
    await userEvent.click(screen.getByRole("button", { name: "Insert table" }));
    await writeCells(["Place", "Price", "Ostia", "12", "Rome", "9"]);
    fireEvent.contextMenu(cell("Ostia"));
    await userEvent.click(screen.getByRole("menuitem", { name: "Column" }));
    await userEvent.click(
      screen.getByRole("menuitem", { name: "Sort by column (Z to A)" }),
    );
    await openNote("ideas");
    await openNote("trips");
    const grid = rowsOf(".cm-table");
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));
    await screen.findByRole("table");

    // Assert
    const written = [
      ["Place", "Price"],
      ["Rome", "9"],
      ["Ostia", "12"],
    ];
    expect(disk["trips.md"]).toBe(
      [
        "Trips",
        "",
        "| Place | Price |",
        "| ----- | ----- |",
        "| Rome  | 9     |",
        "| Ostia | 12    |",
      ].join("\n"),
    );
    expect(grid).toEqual(written);
    expect(rowsOf("table")).toEqual(written);
  });

  async function writeCells(texts: string[]) {
    for (const [index, text] of texts.entries()) {
      if (index > 0) {
        await userEvent.keyboard("{Tab}");
      }
      const content = await waitFor(() => {
        const found = document.querySelector<HTMLElement>(
          ".cm-table .cm-content",
        );
        expect(found).not.toBeNull();
        return found as HTMLElement;
      });
      const written = EditorView.findFromDOM(content) as EditorView;
      act(() =>
        written.dispatch(written.state.replaceSelection(text), {
          userEvent: "input.type",
        }),
      );
    }
  }

  function cell(text: string) {
    return [...document.querySelectorAll<HTMLElement>(".cm-table-cell")].find(
      (found) => found.textContent === text,
    ) as HTMLElement;
  }

  function rowsOf(table: string) {
    return [...document.querySelectorAll(`${table} tr`)].map((row) =>
      [...row.querySelectorAll("th, td")]
        .map((found) => found.textContent)
        .filter((text) => text !== ""),
    );
  }

  function select(anchor: number, head: number) {
    act(() => editor()?.dispatch({ selection: { anchor, head } }));
  }

  async function openSettings(section: string) {
    await userEvent.click(screen.getByRole("button", { name: "Settings" }));
    const dialog = await screen.findByRole("dialog", { name: "Settings" });
    await userEvent.click(within(dialog).getByRole("tab", { name: section }));
    return dialog;
  }

  async function openVault() {
    render(<Workspace i18n={await createI18n("en")} />);
    await userEvent.click(await screen.findByRole("button", { name: /work/ }));
    await screen.findByRole("treeitem", { name: "ideas" });
  }

  async function openNote(title: string) {
    await userEvent.click(screen.getByRole("treeitem", { name: title }));
    await screen.findByRole("heading", { level: 1, name: title });
    await waitFor(() => expect(editor()).not.toBeNull());
  }

  function editor(): EditorView | null {
    const content = document.querySelector<HTMLElement>(".cm-content");
    return content && EditorView.findFromDOM(content);
  }

  function write(text: string, at: number) {
    act(() =>
      editor()?.dispatch({
        changes: { from: at, insert: text },
        selection: { anchor: at + text.length },
        userEvent: "input.type",
      }),
    );
  }

  function foldMarkers() {
    return [
      ...document.querySelectorAll<HTMLElement>(
        '.cm-gutterElement:not([style*="hidden"]) .cm-fold-marker',
      ),
    ];
  }

  function respond(command: string, args: Record<string, unknown>) {
    switch (command) {
      case "preferences_get":
        return {
          locale: "en",
          theme: "system",
          autoSyncMinutes: 5,
          syncMode: "automatic",
          knownVaults: ["/vaults/work"],
          recentCommands: [],
        };
      case "notes_open_vault":
        return { path: "/vaults/work", name: "work" };
      case "notes_list_entries":
        return Object.keys(disk).map((path) => ({ path, kind: "note" }));
      case "notes_read_note":
        return disk[args.path as string];
      case "notes_save_note":
        disk[args.path as string] = args.content as string;
        return null;
      case "notes_read_properties":
        return { properties: [], bodyStart: 0, valid: true };
      case "notes_get_properties_display":
        return "visible";
      case "notes_get_editor_settings":
        return { spellcheck: true, vimMode: false, livePreview: true };
      case "notes_get_files_and_links":
        return useFilesAndLinks.getInitialState();
      case "notes_get_hotkeys":
        return hotkeys;
      case "notes_set_hotkeys":
        hotkeys = [
          ...hotkeys.filter(({ command }) => command !== args.command),
          args as CommandHotkeysView,
        ];
        return null;
      case "notes_graph":
        return { nodes: [{ id: "ideas.md", resolved: true }], links: [] };
      case "notes_get_pinned_commands":
      case "notes_list_bookmarks":
      case "notes_list_properties":
      case "notes_list_tags":
      case "notes_list_templates":
      case "notes_find_backlinks":
      case "notes_find_unlinked_mentions":
        return [];
      case "sync_get_status":
        return {
          isRepository: true,
          branch: "main",
          remote: "https://git.example.com/work.git",
          pendingChanges: 0,
          ahead: 0,
          behind: 0,
        };
      default:
        return null;
    }
  }
});
