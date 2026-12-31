import { EditorView } from "@codemirror/view";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useFilesAndLinks } from "../notes/store/filesAndLinksStore";
import { createI18n } from "../shared/i18n";
import { resetStores } from "../shared/testing/resetStores";
import { Workspace } from "./Workspace";

describe("editing the notes of a vault from opening it to what is saved", () => {
  let disk: Record<string, string>;

  beforeEach(() => {
    resetStores();
    localStorage.clear();
    disk = { "ideas.md": "Ideas" };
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
