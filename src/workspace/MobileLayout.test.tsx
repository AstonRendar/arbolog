import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "../shared/i18n";
import { useFilesAndLinks } from "../notes/store/filesAndLinksStore";
import { resetStores } from "../shared/testing/resetStores";
import { givenAScreenOf } from "../shared/testing/screenWidth";
import { Workspace } from "./Workspace";

describe("navigation drawer on narrow screens", () => {
  beforeEach(() => {
    resetStores();
    mockIPC((command) => respond(command), { shouldMockEvents: true });
  });

  afterEach(async () => {
    cleanup();
    await new Promise((resolve) => setTimeout(resolve, 0));
    clearMocks();
    vi.unstubAllGlobals();
  });

  it("opens the navigation from the menu button", async () => {
    // Arrange
    await openVault();

    // Act
    await userEvent.click(screen.getByRole("button", { name: "Show notes" }));

    // Assert
    expect(shell()).toHaveAttribute("data-navigation", "open");
  });

  it("closes the navigation when a note is chosen", async () => {
    // Arrange
    await openVault();
    await userEvent.click(screen.getByRole("button", { name: "Show notes" }));

    // Act
    await userEvent.click(screen.getByRole("treeitem", { name: "ideas" }));

    // Assert
    await waitFor(() =>
      expect(shell()).toHaveAttribute("data-navigation", "closed"),
    );
  });

  it("closes the navigation when tapping outside it", async () => {
    // Arrange
    await openVault();
    await userEvent.click(screen.getByRole("button", { name: "Show notes" }));

    // Act
    await userEvent.click(screen.getByTestId("navigation-backdrop"));

    // Assert
    expect(shell()).toHaveAttribute("data-navigation", "closed");
  });

  it("goes from the search to the tree and then closes with Escape", async () => {
    // Arrange
    givenAScreenOf(412);
    await openVault();
    await userEvent.click(screen.getByRole("button", { name: "Show notes" }));
    await userEvent.click(screen.getByRole("button", { name: "Search" }));

    // Act
    await userEvent.keyboard("{Escape}");
    const afterOne = shell().dataset.navigation;
    const tree = screen.queryByRole("treeitem", { name: "ideas" });
    await userEvent.keyboard("{Escape}");

    // Assert
    expect(tree).toBeInTheDocument();
    expect(afterOne).toBe("open");
    expect(shell()).toHaveAttribute("data-navigation", "closed");
  });

  it.each([
    "Find in note",
    "Bold",
    "Insert table",
    "Switch between editing and preview",
    "Toggle live preview and source mode",
    "Split right",
    "Go to next tab",
    "Open today's note",
    "Create new unique note",
  ])("shows the open note when “%s” is run from it", async (command) => {
    // Arrange
    await openVault();
    await openNote();
    await userEvent.click(screen.getByRole("button", { name: "Show notes" }));

    // Act
    await runCommand(command);

    // Assert
    await waitFor(() =>
      expect(shell()).toHaveAttribute("data-navigation", "closed"),
    );
  });

  it.each([
    "Search in all files",
    "Sync now",
    "Settings",
    "Open graph view",
    "Merge current file with another file\u2026",
  ])("stays open when “%s” is run from it", async (command) => {
    // Arrange
    await openVault();
    await openNote();
    await userEvent.click(screen.getByRole("button", { name: "Show notes" }));

    // Act
    await runCommand(command);

    // Assert
    expect(shell()).toHaveAttribute("data-navigation", "open");
  });

  it("shows the open note when its search is asked for with the hotkey", async () => {
    // Arrange
    await openVault();
    await openNote();
    await userEvent.click(screen.getByRole("button", { name: "Show notes" }));

    // Act
    await userEvent.keyboard("{Control>}f{/Control}");

    // Assert
    await waitFor(() =>
      expect(document.querySelector(".cm-search")).toBeInTheDocument(),
    );
    expect(shell()).toHaveAttribute("data-navigation", "closed");
  });

  async function openVault() {
    const i18n = await createI18n("en");
    render(<Workspace i18n={i18n} />);
    await userEvent.click(await screen.findByRole("button", { name: /work/ }));
    await screen.findByRole("treeitem", { name: "ideas" });
  }

  async function openNote() {
    await userEvent.click(screen.getByRole("treeitem", { name: "ideas" }));
    await waitFor(() =>
      expect(document.querySelector(".cm-content")).toBeInTheDocument(),
    );
  }

  async function runCommand(name: string) {
    await userEvent.click(
      screen.getByRole("button", { name: "Command palette" }),
    );
    const palette = screen.getByRole("dialog", { name: "Command palette" });
    await userEvent.type(within(palette).getByRole("combobox"), name);
    await userEvent.click(within(palette).getByText(name));
  }

  function shell() {
    return screen.getByTestId("app-shell");
  }

  function respond(command: string) {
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
        return [{ path: "ideas.md", kind: "note" }];
      case "notes_read_properties":
        return { properties: [], bodyStart: 0, valid: true };
      case "notes_get_editor_settings":
        return { spellcheck: true, vimMode: false, livePreview: true };
      case "notes_open_daily_note":
      case "notes_create_unique_note":
        return { path: "ideas.md", created: false };
      case "notes_graph":
        return { nodes: [], links: [] };
      case "notes_get_hotkeys":
      case "notes_get_pinned_commands":
        return [];
      case "notes_get_files_and_links":
        return useFilesAndLinks.getInitialState();
      case "notes_list_bookmarks":
      case "notes_list_properties":
      case "notes_list_tags":
        return [];
      case "notes_read_note":
        return "";
      case "notes_find_backlinks":
      case "notes_find_unlinked_mentions":
      case "sync_list_note_history":
        return [];
      case "sync_get_status":
        return {
          isRepository: false,
          branch: null,
          remote: null,
          pendingChanges: 0,
          ahead: 0,
          behind: 0,
        };
      default:
        return null;
    }
  }
});
