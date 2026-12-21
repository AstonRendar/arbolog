import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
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
};
const MOBILE: CapabilitiesView = {
  canOpenFolders: false,
  canPrint: false,
  canOpenWindows: false,
  managedVaultsFolder: "/data/vaults",
};

describe("vault switcher", () => {
  let calls: Call[];
  let capabilities: CapabilitiesView;
  let recentVaults: string[];
  let missing: string[];

  beforeEach(() => {
    resetStores();
    calls = [];
    capabilities = DESKTOP;
    recentVaults = ["/vaults/work", "/vaults/diary"];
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

  it("lists every vault in the app storage on mobile", async () => {
    // Arrange
    capabilities = MOBILE;
    recentVaults = ["/data/vaults/work"];
    await openVault("work");

    // Act
    await openSwitcher();

    // Assert
    expect(await optionLabels()).toEqual([
      "journal",
      "Recipes",
      "workCurrent vault",
      "Manage vaults…",
    ]);
  });

  it("lists the recent vaults on desktop", async () => {
    // Arrange
    await openVault("work");

    // Act
    await openSwitcher();

    // Assert
    expect(await optionLabels()).toEqual([
      "workCurrent vault",
      "diary/vaults/diary",
      "Manage vaults…",
    ]);
    expect(commands()).not.toContain("notes_list_vaults");
  });

  it("filters the vaults by name", async () => {
    // Arrange
    await openVault("work");
    await openSwitcher();

    // Act
    await userEvent.type(screen.getByRole("combobox"), "dia");

    // Assert
    expect(await optionLabels()).toEqual([
      "diary/vaults/diary",
      "Manage vaults…",
    ]);
  });

  it("saves pending edits and opens the chosen vault", async () => {
    // Arrange
    await openVault("work");
    await userEvent.click(screen.getByRole("treeitem", { name: "ideas" }));
    await waitFor(() => expect(useEditor.getState().path).toBe("ideas.md"));
    useEditor.getState().edit("changed");
    await openSwitcher();

    // Act
    await userEvent.click(await screen.findByRole("option", { name: /diary/ }));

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

  it("keeps the open vault when the current one is chosen", async () => {
    // Arrange
    await openVault("work");
    await openSwitcher();
    const opened = commands().filter((c) => c === "notes_open_vault").length;

    // Act
    await userEvent.click(
      await screen.findByRole("option", { name: /Current vault/ }),
    );

    // Assert
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(commands().filter((c) => c === "notes_open_vault").length).toBe(
      opened,
    );
  });

  it("forgets a recent vault that no longer exists", async () => {
    // Arrange
    missing = ["/vaults/diary"];
    await openVault("work");
    await openSwitcher();

    // Act
    await userEvent.click(await screen.findByRole("option", { name: /diary/ }));

    // Assert
    await waitFor(() =>
      expect(calls).toContainEqual({
        command: "preferences_forget_vault",
        args: { path: "/vaults/diary" },
      }),
    );
    expect(vaultName()).toHaveTextContent("work");
  });

  it("goes to the welcome screen to manage vaults", async () => {
    // Arrange
    await openVault("work");
    await openSwitcher();

    // Act
    await userEvent.click(
      await screen.findByRole("option", { name: "Manage vaults…" }),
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
    await userEvent.type(screen.getByRole("combobox"), "another vault");
    await userEvent.keyboard("{Enter}");

    // Assert
    expect(
      await screen.findByRole("dialog", { name: "Switch vault" }),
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

  async function openSwitcher() {
    await userEvent.click(vaultName());
    await screen.findByRole("dialog", { name: "Switch vault" });
  }

  function vaultName() {
    const [button] = screen.getAllByRole("button", { name: /Switch vault/ });
    if (!button) {
      throw new Error("no vault switcher button");
    }
    return button;
  }

  async function optionLabels() {
    await waitFor(() =>
      expect(screen.getAllByRole("option").length).toBeGreaterThan(1),
    );
    return screen.getAllByRole("option").map((option) => option.textContent);
  }

  function commands() {
    return calls.map((call) => call.command);
  }

  function respond(command: string, args: Record<string, unknown>) {
    switch (command) {
      case "app_capabilities":
        return capabilities;
      case "preferences_get":
      case "preferences_forget_vault":
        return {
          locale: "en",
          theme: "system",
          autoSyncMinutes: 5,
          recentVaults: recentVaults.filter((path) => path !== args.path),
          recentCommands: [],
        };
      case "notes_list_vaults":
        return ["journal", "Recipes", "work"].map((name) => ({
          name,
          path: `/data/vaults/${name}`,
        }));
      case "notes_open_vault": {
        const path = String(args.path);
        if (missing.includes(path)) {
          return Promise.reject({ code: "vault_not_found", params: {} });
        }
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
