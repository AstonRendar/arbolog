import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useVault } from "../../notes/store/vaultStore";
import { usePreferences } from "../../preferences/store/preferencesStore";
import type { PreferencesView } from "../../shared/bindings/PreferencesView";
import { createI18n } from "../../shared/i18n";
import { resetStores } from "../../shared/testing/resetStores";
import type { Command } from "../commands";
import { SettingsDialog, type SettingsSection } from "./SettingsDialog";

const PREFERENCES: PreferencesView = {
  locale: "en",
  theme: "system",
  autoSyncMinutes: 5,
  syncMode: "automatic",
  knownVaults: [],
  recentCommands: [],
};

const COMMANDS: Command[] = [
  {
    id: "random-note",
    label: "commands.randomNote",
    group: "notes",
    run: vi.fn(),
  },
];

describe("SettingsDialog", () => {
  let updates: Record<string, unknown>[];

  beforeEach(() => {
    resetStores();
    updates = [];
    usePreferences.setState({ preferences: PREFERENCES });
    mockIPC((command, args) => {
      if (command === "preferences_update") {
        updates.push(args as Record<string, unknown>);
        return { ...PREFERENCES, ...(args as object) };
      }
      return command === "sync_get_credential_kind" ? "none" : null;
    });
  });

  afterEach(() => {
    clearMocks();
  });

  it("goes from one section to another and back", async () => {
    // Arrange
    givenAnOpenVault();
    await renderDialog();

    // Act
    await userEvent.click(screen.getByRole("tab", { name: "Appearance" }));
    const appearance = screen.getByRole("tabpanel", { name: "Appearance" });
    const theme = screen.getByLabelText("Theme");
    await userEvent.click(screen.getByRole("tab", { name: "General" }));

    // Assert
    expect(appearance).toContainElement(theme);
    expect(screen.getByRole("tabpanel", { name: "General" })).toContainElement(
      screen.getByLabelText("Language"),
    );
    expect(screen.getByRole("tab", { name: "General" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("opens in the section asked for", async () => {
    // Arrange
    givenAnOpenVault();

    // Act
    await renderDialog({ section: "hotkeys" });

    // Assert
    expect(
      screen.getByRole("tabpanel", { name: "Hotkeys" }),
    ).toBeInTheDocument();
  });

  it("leaves out what belongs to a vault when none is open", async () => {
    // Act
    await renderDialog();

    // Assert
    expect(
      screen.getAllByRole("tab").map((tab) => tab.getAttribute("aria-label")),
    ).toEqual(["General", "Appearance", "GitHub"]);
  });

  it("applies a choice as soon as it is made", async () => {
    // Arrange
    await renderDialog();

    // Act
    await userEvent.selectOptions(screen.getByLabelText("Language"), "ca");

    // Assert
    await waitFor(() =>
      expect(updates).toEqual([
        {
          locale: "ca",
          theme: "system",
          autoSyncMinutes: 5,
          syncMode: "automatic",
        },
      ]),
    );
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  });

  it("saves the minutes on leaving the field and never a blank", async () => {
    // Arrange
    await renderDialog({ section: "github" });
    const minutes = screen.getByLabelText("Sync every (minutes, 0 = off)");

    // Act
    await userEvent.clear(minutes);
    await userEvent.tab();
    const afterBlank = (minutes as HTMLInputElement).value;
    await userEvent.clear(minutes);
    await userEvent.type(minutes, "15");
    const whileTyping = [...updates];
    await userEvent.tab();

    // Assert
    expect(afterBlank).toBe("5");
    expect(whileTyping).toEqual([]);
    await waitFor(() =>
      expect(updates).toMatchObject([{ autoSyncMinutes: 15 }]),
    );
  });

  it("saves what was being typed when it is closed with Escape", async () => {
    // Arrange
    const onClose = vi.fn();
    await renderDialog({ section: "github", onClose });
    const minutes = screen.getByLabelText("Sync every (minutes, 0 = off)");

    // Act
    await userEvent.clear(minutes);
    await userEvent.type(minutes, "30{Escape}");

    // Assert
    expect(onClose).toHaveBeenCalled();
    await waitFor(() =>
      expect(updates).toMatchObject([{ autoSyncMinutes: 30 }]),
    );
  });

  it("closes with Escape before anything is touched, and with its button", async () => {
    // Arrange
    const onClose = vi.fn();
    await renderDialog({ onClose });

    // Act
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    // Assert
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("stays open when Escape only stops recording a hotkey", async () => {
    // Arrange
    givenAnOpenVault();
    const onClose = vi.fn();
    await renderDialog({ section: "hotkeys", onClose });
    await userEvent.click(
      screen.getByRole("button", {
        name: "Set a hotkey for “Open random note”",
      }),
    );

    // Act
    await userEvent.keyboard("{Escape}");

    // Assert
    expect(onClose).not.toHaveBeenCalled();
  });

  async function renderDialog({
    section,
    onClose = vi.fn(),
  }: { section?: SettingsSection; onClose?: () => void } = {}) {
    const i18n = await createI18n("en");
    render(
      <I18nextProvider i18n={i18n}>
        <SettingsDialog
          section={section}
          commands={COMMANDS}
          onClose={onClose}
        />
      </I18nextProvider>,
    );
  }
});

function givenAnOpenVault() {
  useVault.setState({ vault: { path: "/vaults/work", name: "work" } });
}
