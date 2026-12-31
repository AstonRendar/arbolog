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
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useFilesAndLinks } from "../notes/store/filesAndLinksStore";
import type { CapabilitiesView } from "../shared/bindings/CapabilitiesView";
import { createI18n } from "../shared/i18n";
import { resetStores } from "../shared/testing/resetStores";
import { givenAScreenOf } from "../shared/testing/screenWidth";
import { Workspace } from "./Workspace";

const ANDROID: CapabilitiesView = {
  canOpenFolders: false,
  canPrint: false,
  canOpenWindows: false,
  managedVaultsFolder: "/data/arbolog/vaults",
  version: "0.13.0",
  system: "android aarch64",
};
const PHONE = 412;
const PHONE_ON_ITS_SIDE = 915;

describe("the back button of Android", () => {
  let listening: boolean;

  beforeEach(() => {
    resetStores();
    localStorage.setItem("arbolog:without-github", "true");
    listening = false;
    window.ArbologBackButton = {
      listen: (wanted) => {
        listening = wanted;
      },
    };
    givenAScreenOf(PHONE);
    mockIPC((command) => respond(command), { shouldMockEvents: true });
  });

  afterEach(async () => {
    cleanup();
    await new Promise((resolve) => setTimeout(resolve, 0));
    clearMocks();
    vi.unstubAllGlobals();
    delete window.ArbologBackButton;
  });

  it("leaves the app from the welcome screen and from a note", async () => {
    // Arrange
    await openApp();

    // Act
    const fromTheWelcomeScreen = await pressBack();
    await openVault();
    await openNote();
    const fromANote = await pressBack();

    // Assert
    expect(fromTheWelcomeScreen).toBe("left the app");
    expect(fromANote).toBe("left the app");
  });

  it("closes the settings of the welcome screen and then leaves", async () => {
    // Arrange
    await openApp();
    await userEvent.click(screen.getByRole("button", { name: "Settings" }));

    // Act
    const presses = [await pressBack()];
    const settings = screen.queryByRole("dialog", { name: "Settings" });
    presses.push(await pressBack());

    // Assert
    expect(settings).not.toBeInTheDocument();
    expect(presses).toEqual(["closed something", "left the app"]);
  });

  it("closes the form to clone, but not while it is cloning", async () => {
    // Arrange
    await openApp();
    const cloneButton = screen.getByRole("button", {
      name: "Clone repository",
    });
    await userEvent.click(cloneButton);

    // Act
    const beforeCloning = await pressBack();
    const closedForm = screen.queryByLabelText("Repository address");
    await userEvent.click(cloneButton);
    await userEvent.type(
      screen.getByLabelText("Repository address"),
      "https://git.example.com/notes.git{Enter}",
    );
    await screen.findByText(/Cloning/);
    const whileCloning = await pressBack();

    // Assert
    expect(beforeCloning).toBe("closed something");
    expect(closedForm).not.toBeInTheDocument();
    expect(whileCloning).toBe("left the app");
  });

  it("closes a menu, then the sidebar it was opened from, and then leaves", async () => {
    // Arrange
    await openApp();
    await openVault();
    await userEvent.click(screen.getByRole("button", { name: "Show notes" }));
    fireEvent.contextMenu(screen.getByRole("treeitem", { name: "ideas" }));
    await screen.findByRole("menu");

    // Act
    await pressBack();
    const afterOne = [screen.queryByRole("menu"), navigation()];
    await pressBack();
    const afterTwo = navigation();
    const third = await pressBack();

    // Assert
    expect(afterOne).toEqual([null, "open"]);
    expect(afterTwo).toBe("closed");
    expect(third).toBe("left the app");
  });

  it("closes a window opened from the sidebar before the sidebar", async () => {
    // Arrange
    await openApp();
    await openVault();
    await userEvent.click(screen.getByRole("button", { name: "Show notes" }));
    await userEvent.click(screen.getByRole("button", { name: "New note" }));
    await screen.findByRole("dialog", { name: "New note" });

    // Act
    await pressBack();

    // Assert
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(navigation()).toBe("open");
  });

  it("goes from the search to the tree before closing the sidebar", async () => {
    // Arrange
    await openApp();
    await openVault();
    await runCommand("Search in all files");
    await screen.findByRole("region", { name: "Search" });

    // Act
    await pressBack();
    const afterOne = [
      screen.queryByRole("region", { name: "Search" }),
      navigation(),
    ];
    await pressBack();

    // Assert
    expect(afterOne).toEqual([null, "open"]);
    expect(navigation()).toBe("closed");
  });

  it.each([
    ["Open note", "Open note"],
    ["Open graph view", "Graph view"],
    ["Manage workspaces", "Manage workspaces"],
    ["Settings", "Settings"],
    ["File recovery", "File recovery"],
    ["My vaults", "My vaults"],
  ])("closes what “%s” opens", async (command, name) => {
    // Arrange
    await openApp();
    await openVault();
    await runCommand(command);
    await screen.findByRole("dialog", { name });

    // Act
    const press = await pressBack();

    // Assert
    expect(press).toBe("closed something");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes the menu of a property before the side panel", async () => {
    // Arrange
    await openApp();
    await openVault();
    await openNote();
    await openSidePanel();
    await userEvent.click(
      await screen.findByRole("button", { name: "Type of status: Text" }),
    );

    // Act
    await pressBack();
    const afterOne = [screen.queryByRole("menu"), sidePanelIsOpen()];
    await pressBack();
    const afterTwo = sidePanelIsOpen();
    const third = await pressBack();

    // Assert
    expect(afterOne).toEqual([null, true]);
    expect(afterTwo).toBe(false);
    expect(third).toBe("left the app");
  });

  it("closes a version of the history before the side panel", async () => {
    // Arrange
    await openApp();
    await openVault();
    await openNote();
    await openSidePanel();
    await userEvent.click(screen.getByRole("tab", { name: "History" }));
    await userEvent.click(
      await screen.findByRole("button", { name: /Update Ideas/ }),
    );
    await screen.findByRole("dialog", { name: "Update Ideas" });

    // Act
    await pressBack();

    // Assert
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(sidePanelIsOpen()).toBe(true);
  });

  it("closes the search inside a note without bringing the keyboard back", async () => {
    // Arrange
    await openApp();
    await openVault();
    await openNote();
    await runCommand("Find in note");
    await waitFor(() => expect(searchInTheNote()).not.toBeNull());
    await userEvent.click(screen.getByRole("textbox", { name: "Find" }));

    // Act
    const presses = [await pressBack()];
    const search = searchInTheNote();
    presses.push(await pressBack());

    // Assert
    expect(search).toBeNull();
    expect(document.querySelector(".cm-content")).not.toHaveFocus();
    expect(presses).toEqual(["closed something", "left the app"]);
  });

  it("closes the search inside a note asked for from the sidebar and then leaves", async () => {
    // Arrange
    await openApp();
    await openVault();
    await openNote();
    await userEvent.click(screen.getByRole("button", { name: "Show notes" }));
    await runCommand("Find in note");
    await waitFor(() => expect(searchInTheNote()).not.toBeNull());
    const sidebar = navigation();

    // Act
    const presses = [await pressBack()];
    const search = searchInTheNote();
    presses.push(await pressBack());

    // Assert
    expect(sidebar).toBe("closed");
    expect(search).toBeNull();
    expect(presses).toEqual(["closed something", "left the app"]);
  });

  it("does not count the side bars where they do not cover the note", async () => {
    // Arrange
    givenAScreenOf(PHONE_ON_ITS_SIDE);
    await openApp();
    await openVault();
    await openNote();
    await openSidePanel();
    await userEvent.click(screen.getByRole("button", { name: "Show notes" }));

    // Act
    const press = await pressBack();

    // Assert
    expect(press).toBe("left the app");
  });

  it("leaves the app when Android asks with nothing open, as after a reload", async () => {
    // Arrange
    await openApp();
    listening = true;

    // Act
    const press = await pressBack();

    // Assert
    expect(press).toBe("left the app");
  });

  it("closes a side bar that covers the note with Escape too", async () => {
    // Arrange
    await openApp();
    await openVault();
    await openNote();
    await openSidePanel();

    // Act
    await userEvent.keyboard("{Escape}");

    // Assert
    expect(sidePanelIsOpen()).toBe(false);
  });

  /** `MainActivity` asks the page only while it listens, and leaves when nothing answers. */
  async function pressBack(): Promise<"closed something" | "left the app"> {
    let answered = false;
    await act(async () => {
      const event = new Event("arbolog:back", { cancelable: true });
      answered = listening && !window.dispatchEvent(event);
    });
    return answered ? "closed something" : "left the app";
  }

  async function openApp() {
    render(<Workspace i18n={await createI18n("en")} />);
    await screen.findByRole("button", { name: "Clone repository" });
  }

  async function openVault() {
    await userEvent.click(screen.getByRole("button", { name: /work/ }));
    await screen.findByRole("treeitem", { name: "ideas" });
  }

  async function openNote() {
    await userEvent.click(screen.getByRole("treeitem", { name: "ideas" }));
    await screen.findByRole("heading", { level: 1, name: "ideas" });
    await waitFor(() =>
      expect(document.querySelector(".cm-content")).not.toBeNull(),
    );
  }

  async function runCommand(name: string) {
    await userEvent.click(
      screen.getByRole("button", { name: "Command palette" }),
    );
    const palette = screen.getByRole("dialog", { name: "Command palette" });
    await userEvent.type(within(palette).getByRole("combobox"), name);
    await userEvent.click(
      within(palette).getAllByRole("option")[0] as HTMLElement,
    );
  }

  async function openSidePanel() {
    await userEvent.click(
      screen.getByRole("button", { name: "Show side panel" }),
    );
  }

  function sidePanelIsOpen() {
    return screen.queryByTestId("side-panel-backdrop") !== null;
  }

  function navigation() {
    return screen.getByTestId("app-shell").dataset.navigation;
  }

  function searchInTheNote() {
    return document.querySelector(".cm-search");
  }

  function respond(command: string) {
    switch (command) {
      case "app_capabilities":
        return ANDROID;
      case "preferences_get":
        return {
          locale: "en",
          theme: "system",
          autoSyncMinutes: 5,
          syncMode: "automatic",
          knownVaults: ["/vaults/work"],
          recentCommands: [],
        };
      case "sync_get_credential_kind":
        return "none";
      case "sync_list_remote_branches":
        return { default: "main", branches: ["main"] };
      case "sync_clone_repository":
        return new Promise(() => {});
      case "notes_open_vault":
        return { path: "/vaults/work", name: "work" };
      case "notes_list_entries":
        return [{ path: "ideas.md", kind: "note" }];
      case "notes_read_note":
        return "Ideas";
      case "notes_read_properties":
        return {
          properties: [
            { key: "status", value: { type: "text", value: "draft" } },
          ],
          bodyStart: 0,
          valid: true,
        };
      case "notes_get_properties_display":
        return "visible";
      case "notes_get_editor_settings":
        return { spellcheck: true, vimMode: false, livePreview: true };
      case "notes_get_files_and_links":
        return useFilesAndLinks.getInitialState();
      case "notes_graph":
        return { nodes: [{ id: "ideas.md", resolved: true }], links: [] };
      case "notes_list_workspaces":
        return { names: [], active: null };
      case "sync_list_note_history":
        return [
          { id: "a1", summary: "Update Ideas", author: "Ana", epochSeconds: 0 },
        ];
      case "sync_read_note_revision":
        return "Older ideas";
      case "sync_get_status":
        return {
          isRepository: true,
          branch: "main",
          remote: "https://git.example.com/work.git",
          pendingChanges: 0,
          ahead: 0,
          behind: 0,
        };
      case "notes_get_hotkeys":
      case "notes_get_pinned_commands":
      case "notes_list_vaults":
      case "notes_list_bookmarks":
      case "notes_list_properties":
      case "notes_list_snapshots":
      case "notes_list_tags":
      case "notes_list_templates":
      case "notes_find_backlinks":
      case "notes_find_unlinked_mentions":
      case "notes_list_outgoing_links":
      case "notes_find_outgoing_mentions":
        return [];
      default:
        return null;
    }
  }
});
