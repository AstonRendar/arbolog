import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useHotkeys } from "../../notes/store/hotkeyStore";
import { createI18n } from "../../shared/i18n";
import { resetStores } from "../../shared/testing/resetStores";
import type { Command } from "../commands";
import { HotkeySettings } from "./HotkeySettings";

const COMMANDS: Command[] = [
  {
    id: "switcher:open",
    label: "commands.openSwitcher",
    group: "notes",
    hotkey: "Mod+O",
    run: vi.fn(),
  },
  {
    id: "random-note",
    label: "commands.randomNote",
    group: "notes",
    run: vi.fn(),
  },
  {
    id: "workspace:close",
    label: "commands.closeTab",
    group: "tabs",
    hotkey: "Mod+W",
    run: vi.fn(),
  },
];

describe("HotkeySettings", () => {
  let saved: Record<string, unknown>[];

  beforeEach(() => {
    resetStores();
    saved = [];
    mockIPC((command, args) => {
      if (command === "notes_set_hotkeys") {
        saved.push(args as Record<string, unknown>);
      }
      return null;
    });
  });

  afterEach(() => {
    clearMocks();
  });

  async function renderSettings() {
    const i18n = await createI18n("en");
    render(
      <I18nextProvider i18n={i18n}>
        <HotkeySettings commands={COMMANDS} />
      </I18nextProvider>,
    );
  }

  it("shows the commands by groups with their hotkeys filled in", async () => {
    // Act
    await renderSettings();

    // Assert
    const notes = screen.getByRole("region", { name: "Notes" });
    expect(within(notes).getByText("Ctrl+O")).toBeInTheDocument();
    expect(within(notes).getByText("Blank")).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Tabs and panes" })).getByText(
        "Ctrl+W",
      ),
    ).toBeInTheDocument();
  });

  it("gives a hotkey to a command by pressing on its blank", async () => {
    // Arrange
    await renderSettings();

    // Act
    await userEvent.click(
      screen.getByRole("button", {
        name: "Set a hotkey for “Open random note”",
      }),
    );
    await userEvent.keyboard("{Control>}r{/Control}");

    // Assert
    await waitFor(() =>
      expect(saved).toEqual([
        {
          command: "random-note",
          hotkeys: [{ modifiers: ["Mod"], key: "R" }],
        },
      ]),
    );
    expect(await screen.findByText("Ctrl+R")).toBeInTheDocument();
  });

  it("changes a hotkey by pressing on it", async () => {
    // Arrange
    await renderSettings();

    // Act
    await userEvent.click(
      screen.getByRole("button", { name: "Change Ctrl+O of “Open note”" }),
    );
    await userEvent.keyboard("{Control>}{Shift>}k{/Shift}{/Control}");

    // Assert
    await waitFor(() =>
      expect(saved).toEqual([
        {
          command: "switcher:open",
          hotkeys: [{ modifiers: ["Mod", "Shift"], key: "K" }],
        },
      ]),
    );
  });

  it("adds a second hotkey to a command", async () => {
    // Arrange
    await renderSettings();

    // Act
    await userEvent.click(
      screen.getByRole("button", { name: "Add a hotkey to “Open note”" }),
    );
    await userEvent.keyboard("{F2}");

    // Assert
    await waitFor(() =>
      expect(saved).toEqual([
        {
          command: "switcher:open",
          hotkeys: [
            { modifiers: ["Mod"], key: "O" },
            { modifiers: [], key: "F2" },
          ],
        },
      ]),
    );
  });

  it("keeps waiting when the key alone would be text", async () => {
    // Arrange
    await renderSettings();
    await userEvent.click(
      screen.getByRole("button", {
        name: "Set a hotkey for “Open random note”",
      }),
    );

    // Act
    await userEvent.keyboard("d");
    const refused = screen.getByText("Hold Ctrl or Alt too");
    await userEvent.keyboard("{Alt>}d{/Alt}");

    // Assert
    expect(refused).toBeInstanceOf(HTMLElement);
    await waitFor(() =>
      expect(saved).toEqual([
        { command: "random-note", hotkeys: [{ modifiers: ["Alt"], key: "D" }] },
      ]),
    );
  });

  it("leaves the hotkey as it was on Escape or on going elsewhere", async () => {
    // Arrange
    await renderSettings();
    const change = () =>
      userEvent.click(
        screen.getByRole("button", { name: "Change Ctrl+O of “Open note”" }),
      );

    // Act
    await change();
    await userEvent.keyboard("{Escape}");
    const afterEscape = screen.queryByText("Press the keys…");
    await change();
    await userEvent.click(screen.getByRole("searchbox"));

    // Assert
    expect(afterEscape).not.toBeInTheDocument();
    expect(screen.queryByText("Press the keys…")).not.toBeInTheDocument();
    expect(saved).toEqual([]);
  });

  it("removes a default hotkey and restores it", async () => {
    // Arrange
    await renderSettings();

    // Act
    await userEvent.click(
      screen.getByRole("button", { name: "Remove Ctrl+O" }),
    );
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Restore the default hotkeys of “Open note”",
      }),
    );

    // Assert
    expect(saved).toEqual([
      { command: "switcher:open", hotkeys: [] },
      { command: "switcher:open", hotkeys: null },
    ]);
    expect(await screen.findByText("Ctrl+O")).toBeInTheDocument();
  });

  it("names the other command that uses a hotkey", async () => {
    // Arrange
    useHotkeys.setState({
      custom: { "random-note": [{ modifiers: ["Mod"], key: "O" }] },
    });

    // Act
    await renderSettings();

    // Assert
    expect(
      screen.getByTitle("“Open random note” uses it too"),
    ).toHaveTextContent("Ctrl+O");
    expect(screen.getByTitle("“Open note” uses it too")).toHaveTextContent(
      "Ctrl+O",
    );
  });
});
