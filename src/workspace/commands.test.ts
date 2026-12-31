import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetStores } from "../shared/testing/resetStores";
import { shellCommands, type ShellActions } from "./commands";
import { parseHotkey, runsCommands, sameHotkey } from "./hotkeys";

const ACTIONS = new Proxy({} as ShellActions, { get: () => vi.fn() });

describe("commands", () => {
  beforeEach(() => {
    resetStores();
    mockIPC(() => null, { shouldMockEvents: true });
  });

  afterEach(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    clearMocks();
  });

  it.each([true, false])(
    "have default hotkeys that do not clash (macOS: %s)",
    (mac) => {
      // Arrange
      const hotkeys = shellCommands(ACTIONS, true, true, true, true).flatMap(
        ({ id, hotkey }) =>
          hotkey ? [{ id, hotkey: parseHotkey(hotkey) }] : [],
      );

      // Act
      const clashes = hotkeys.filter(({ id, hotkey }) =>
        hotkeys.some(
          (other) => other.id !== id && sameHotkey(other.hotkey, hotkey, mac),
        ),
      );

      // Assert
      expect(clashes).toEqual([]);
      expect(hotkeys.every(({ hotkey }) => runsCommands(hotkey))).toBe(true);
    },
  );

  it.each([
    ["file-explorer:new-file", "Mod+N"],
    ["app:open-settings", "Mod+,"],
    ["graph:open", "Mod+G"],
    ["daily-notes", "Mod+Shift+D"],
    ["editor:toggle-bold", "Mod+B"],
    ["editor:toggle-italics", "Mod+I"],
    ["editor:insert-link", "Mod+K"],
    ["editor:set-heading-1", "Mod+Alt+1"],
    ["markdown:toggle-preview", "Mod+E"],
  ])("gives %s the hotkey %s", (id, hotkey) => {
    // Act
    const command = shellCommands(ACTIONS, true).find(
      (option) => option.id === id,
    );

    // Assert
    expect(command?.hotkey).toBe(hotkey);
  });

  it("show the note, except those that open something else or act on the vault", () => {
    // Arrange
    const showNote = vi.fn();
    const actions = new Proxy({} as ShellActions, {
      get: (_, name) => (name === "showNote" ? showNote : vi.fn()),
    });

    // Act
    const others = shellCommands(actions, true, true, true, true)
      .filter(({ run }) => {
        showNote.mockClear();
        run();
        return showNote.mock.calls.length === 0;
      })
      .map(({ id }) => id);

    // Assert
    expect(others).toEqual([
      "switcher:open",
      "command-palette:open",
      "global-search:open",
      "file-explorer:new-file",
      "file-explorer:new-folder",
      "bases:new-file",
      "canvas:new-file",
      "arbolog:sync",
      "arbolog:name-version",
      "arbolog:choose-branch",
      "graph:open",
      "workspaces:save-and-load",
      "file-recovery:open",
      "app:open-settings",
      "arbolog:open-hotkeys",
      "app:open-vault",
      "arbolog:save-to-github",
      "note-composer:merge-file",
    ]);
  });
});
