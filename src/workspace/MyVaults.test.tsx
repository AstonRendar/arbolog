import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useEditor } from "../notes/store/editorStore";
import { useFilesAndLinks } from "../notes/store/filesAndLinksStore";
import type { CapabilitiesView } from "../shared/bindings/CapabilitiesView";
import { createI18n } from "../shared/i18n";
import { resetStores } from "../shared/testing/resetStores";
import { Workspace } from "./Workspace";

type Call = { command: string; args: Record<string, unknown> };

const DESKTOP: CapabilitiesView = {
  canOpenFolders: true,
  canPrint: true,
  canOpenWindows: true,
  managedVaultsFolder: null,
  version: "0.9.0",
  system: "macos aarch64",
};

describe("my vaults", () => {
  let calls: Call[];
  let knownVaults: string[];
  let missing: string[];
  let opened: string;

  beforeEach(() => {
    resetStores();
    calls = [];
    knownVaults = ["/vaults/work", "/vaults/diary", "/vaults/old"];
    missing = [];
    mockIPC(
      (command, args) => {
        const values = (args ?? {}) as Record<string, unknown>;
        calls.push({ command, args: values });
        return respond(command, values);
      },
      { shouldMockEvents: true },
    );
  });

  afterEach(async () => {
    cleanup();
    await new Promise((resolve) => setTimeout(resolve, 0));
    clearMocks();
  });

  it("lists every vault with where it is saved", async () => {
    // Arrange
    await openVault("work");

    // Act
    await openMyVaults();

    // Assert
    expect(await vaultLabels()).toEqual([
      "workCurrent vaultgithub.com/me/work",
      "diaryOnly on this device",
      "oldIts folder is not there now",
    ]);
  });

  it("filters the vaults by name or repository", async () => {
    // Arrange
    await openVault("work");
    await openMyVaults();

    // Act
    await userEvent.type(screen.getByRole("searchbox"), "github");

    // Assert
    expect(await vaultLabels()).toEqual([
      "workCurrent vaultgithub.com/me/work",
    ]);
  });

  it("opens the first match with Enter", async () => {
    // Arrange
    await openVault("work");
    await openMyVaults();
    await vaultLabels();

    // Act
    await userEvent.type(screen.getByRole("searchbox"), "dia{Enter}");

    // Assert
    await waitFor(() => expect(vaultName()).toHaveTextContent("diary"));
  });

  it("saves pending edits and opens the chosen vault", async () => {
    // Arrange
    await openVault("work");
    await userEvent.click(screen.getByRole("treeitem", { name: "ideas" }));
    await waitFor(() => expect(useEditor.getState().path).toBe("ideas.md"));
    useEditor.getState().edit("changed");
    await openMyVaults();

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: /^diary/ }),
    );

    // Assert
    await waitFor(() => expect(vaultName()).toHaveTextContent("diary"));
    const saved = commands().indexOf("notes_save_note");
    expect(saved).toBeGreaterThan(-1);
    expect(saved).toBeLessThan(commands().lastIndexOf("notes_open_vault"));
    expect(calls).toContainEqual({
      command: "notes_save_note",
      args: { path: "ideas.md", content: "changed" },
    });
  });

  it("shows the state of the vault it has switched to", async () => {
    // Arrange
    await openVault("work");
    await screen.findByText("0 pending");
    await openMyVaults();

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: /^diary/ }),
    );

    // Assert
    expect(await screen.findByText("Not versioned")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save to GitHub" }),
    ).toBeInTheDocument();
  });

  it("keeps the open vault when the current one is chosen", async () => {
    // Arrange
    await openVault("work");
    await openMyVaults();
    const times = commands().filter((c) => c === "notes_open_vault").length;

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: /Current vault/ }),
    );

    // Assert
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(commands().filter((c) => c === "notes_open_vault").length).toBe(
      times,
    );
  });

  it("forgets a vault that no longer exists when opening it", async () => {
    // Arrange
    missing = ["/vaults/old"];
    await openVault("work");
    await openMyVaults();

    // Act
    await userEvent.click(await screen.findByRole("button", { name: /^old/ }));

    // Assert
    await waitFor(() =>
      expect(calls).toContainEqual({
        command: "preferences_forget_vault",
        args: { path: "/vaults/old" },
      }),
    );
    expect(vaultName()).toHaveTextContent("work");
  });

  it("takes a vault off the list without deleting it", async () => {
    // Arrange
    await openVault("work");
    await openMyVaults();

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Remove diary from the list" }),
    );

    // Assert
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: /^diary/ }),
      ).not.toBeInTheDocument(),
    );
    expect(commands()).not.toContain("notes_delete_vault");
  });

  it("goes to the welcome screen to add a vault", async () => {
    // Arrange
    await openVault("work");
    await openMyVaults();

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Add a vault…" }),
    );

    // Assert
    expect(
      await screen.findByRole("heading", { name: "Recent vaults" }),
    ).toBeInTheDocument();
  });

  it("opens from the command palette", async () => {
    // Arrange
    await openVault("work");
    await userEvent.click(
      screen.getByRole("button", { name: "Command palette" }),
    );

    // Act
    await userEvent.type(screen.getByRole("combobox"), "my vaults");
    await userEvent.keyboard("{Enter}");

    // Assert
    expect(
      await screen.findByRole("dialog", { name: "My vaults" }),
    ).toBeInTheDocument();
  });

  async function openVault(name: string) {
    const i18n = await createI18n("en");
    render(<Workspace i18n={i18n} />);
    await userEvent.click(
      await screen.findByRole("button", { name: new RegExp(`^${name}`) }),
    );
    await screen.findByRole("treeitem", { name: "ideas" });
  }

  async function openMyVaults() {
    await userEvent.click(vaultName());
    await screen.findByRole("dialog", { name: "My vaults" });
  }

  function vaultName() {
    const [button] = screen.getAllByRole("button", { name: /My vaults/ });
    if (!button) {
      throw new Error("no vault button");
    }
    return button;
  }

  async function vaultLabels() {
    const dialog = within(screen.getByRole("dialog", { name: "My vaults" }));
    const items = await dialog.findAllByRole("listitem");
    return items.map((item) => item.textContent);
  }

  function commands() {
    return calls.map((call) => call.command);
  }

  function respond(command: string, args: Record<string, unknown>) {
    switch (command) {
      case "app_capabilities":
        return DESKTOP;
      case "preferences_forget_vault":
        knownVaults = knownVaults.filter((path) => path !== args.path);
        return respond("preferences_get", {});
      case "preferences_get":
        return {
          locale: "en",
          theme: "system",
          autoSyncMinutes: 5,
          syncMode: "automatic",
          knownVaults,
          recentCommands: [],
        };
      case "notes_list_vaults":
        return knownVaults.map((path) => ({
          path,
          name: path.split("/").pop(),
          remote: path === "/vaults/work" ? "github.com/me/work" : null,
          missing: path === "/vaults/old",
        }));
      case "notes_open_vault": {
        const path = String(args.path);
        if (missing.includes(path)) {
          return Promise.reject({ code: "vault_not_found", params: {} });
        }
        opened = path;
        return { path, name: path.split("/").pop() };
      }
      case "notes_list_entries":
        return [{ path: "ideas.md", kind: "note" }];
      case "notes_read_properties":
        return { properties: [], bodyStart: 0, valid: true };
      case "notes_get_editor_settings":
        return { spellcheck: true, vimMode: false, livePreview: true };
      case "notes_get_files_and_links":
        return useFilesAndLinks.getInitialState();
      case "notes_read_note":
        return "";
      case "notes_get_hotkeys":
      case "notes_get_pinned_commands":
      case "notes_list_bookmarks":
      case "notes_list_properties":
      case "notes_list_tags":
      case "notes_find_backlinks":
      case "notes_find_unlinked_mentions":
      case "sync_list_note_history":
        return [];
      case "sync_get_status":
        return {
          isRepository: opened === "/vaults/work",
          branch: opened === "/vaults/work" ? "main" : null,
          remote:
            opened === "/vaults/work" ? "https://github.com/me/work" : null,
          pendingChanges: 0,
          ahead: 0,
          behind: 0,
        };
      default:
        return null;
    }
  }
});
