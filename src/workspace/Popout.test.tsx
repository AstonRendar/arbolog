import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useEditor } from "../notes/store/editorStore";
import { useVault } from "../notes/store/vaultStore";
import { windowGateway } from "../shared/gateway/windowGateway";
import { createI18n } from "../shared/i18n";
import { resetStores } from "../shared/testing/resetStores";
import { moveToNewWindow, popoutOf, popoutUrl } from "./popout";
import { PopoutWorkspace } from "./PopoutWorkspace";

describe("pop-out windows", () => {
  let commands: string[];

  beforeEach(() => {
    resetStores();
    localStorage.clear();
    commands = [];
    mockIPC(
      (command, args) => {
        commands.push(command);
        const values = (args ?? {}) as Record<string, unknown>;
        switch (command) {
          case "notes_open_vault":
            return { path: values.path, name: "work" };
          case "notes_list_entries":
            return [
              { path: "ideas.md", kind: "note" },
              { path: "plan.md", kind: "note" },
            ];
          case "notes_read_note":
            return "# Plan\n";
          case "notes_read_properties":
            return {
              properties: [
                { key: "status", value: { type: "text", value: "draft" } },
              ],
              bodyStart: 0,
              valid: true,
            };
          case "notes_get_editor_settings":
            return { spellcheck: true, vimMode: false, livePreview: true };
          case "notes_get_hotkeys":
          case "notes_list_bookmarks":
          case "notes_list_properties":
            return [];
          case "preferences_get":
            return {
              locale: "en",
              theme: "system",
              autoSyncMinutes: 5,
              syncMode: "automatic",
              knownVaults: [],
              recentCommands: [],
            };
          default:
            return null;
        }
      },
      { shouldMockEvents: true },
    );
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    await new Promise((resolve) => setTimeout(resolve, 0));
    clearMocks();
  });

  it("reads and writes the file a window shows in its address", () => {
    // Arrange
    const popout = {
      vault: "/vaults/work notes",
      file: "Trips/Rome & Paris.md",
    };

    // Act
    const url = popoutUrl(popout);

    // Assert
    expect(popoutOf(url.slice(url.indexOf("?")))).toEqual(popout);
    expect(popoutOf("?vault=%2Fvaults")).toBeNull();
  });

  it("moves a tab to a new window and closes it here", async () => {
    // Arrange
    const open = vi.spyOn(windowGateway, "open").mockResolvedValue();
    await useVault.getState().open("/vaults/work");
    useVault.getState().select("ideas.md");
    useVault.getState().openInNewTab("plan.md");

    // Act
    await moveToNewWindow("plan.md");

    // Assert
    expect(open).toHaveBeenCalledWith(
      expect.stringMatching(/^popout-/),
      "index.html?vault=%2Fvaults%2Fwork&file=plan.md",
      "plan",
    );
    expect(useVault.getState().tabs).toEqual(["ideas.md"]);
  });

  it("shows only its file and leaves the main window's tabs alone", async () => {
    // Arrange
    localStorage.setItem(
      "arbolog:tabs:/vaults/work",
      JSON.stringify({ panes: [{ tabs: ["ideas.md"], selected: "ideas.md" }] }),
    );
    const i18n = await createI18n("en");

    // Act
    render(
      <PopoutWorkspace
        i18n={i18n}
        popout={{ vault: "/vaults/work", file: "plan.md" }}
      />,
    );

    // Assert
    expect(
      await screen.findByRole("heading", { level: 1, name: "plan" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(useVault.getState().tabs).toEqual(["plan.md"]));
    expect(document.title).toBe("plan");
    expect(localStorage.getItem("arbolog:tabs:/vaults/work")).toContain(
      "ideas.md",
    );
    expect(commands).not.toContain("sync_get_status");
    expect(await screen.findByRole("combobox", { name: "status" })).toHaveValue(
      "draft",
    );
  });

  it("runs the editor commands with their hotkeys", async () => {
    // Arrange
    const i18n = await createI18n("en");
    render(
      <PopoutWorkspace
        i18n={i18n}
        popout={{ vault: "/vaults/work", file: "plan.md" }}
      />,
    );
    const content = await waitFor(() => {
      const found = document.querySelector<HTMLElement>(".cm-content");
      expect(found).not.toBeNull();
      return found;
    });
    content?.focus();

    // Act
    await userEvent.keyboard("{Control>}l{/Control}");

    // Assert
    await waitFor(() =>
      expect(useEditor.getState().draft).toBe("- [ ] # Plan\n"),
    );
  });
});
