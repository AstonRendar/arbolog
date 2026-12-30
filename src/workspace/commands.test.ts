import { describe, expect, it, vi } from "vitest";
import { shellCommands, type ShellActions } from "./commands";
import { parseHotkey, runsCommands, sameHotkey } from "./hotkeys";

const ACTIONS = new Proxy({} as ShellActions, { get: () => vi.fn() });

describe("commands", () => {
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
});
