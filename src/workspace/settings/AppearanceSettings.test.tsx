import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useAppearance } from "../../notes/store/appearanceStore";
import { createI18n } from "../../shared/i18n";
import { resetStores } from "../../shared/testing/resetStores";
import { useVault } from "../../notes/store/vaultStore";
import { AppearanceSettings } from "./AppearanceSettings";

describe("AppearanceSettings", () => {
  let saved: unknown[];

  beforeEach(() => {
    resetStores();
    useVault.setState({ vault: { path: "/vaults/work", name: "work" } });
    saved = [];
    mockIPC((command, args) => {
      const values = (args ?? {}) as Record<string, unknown>;
      if (command === "notes_set_appearance") {
        saved.push(values.appearance);
      }
      if (command === "notes_read_snippet") {
        return `/* ${values.name as string} */`;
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
        <AppearanceSettings />
      </I18nextProvider>,
    );
  }

  it("explains where snippets go when the vault has none", async () => {
    // Act
    await renderSettings();

    // Assert
    expect(screen.getByText(/\.obsidian\/snippets/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Accent colour")).not.toBeInTheDocument();
  });

  it("saves each change as it is made and loads the snippets' CSS", async () => {
    // Arrange
    useAppearance.setState({ snippets: ["dark", "wide"] });
    await renderSettings();

    // Act
    fireEvent.change(screen.getByLabelText("Font size: 16 px"), {
      target: { value: "20" },
    });
    await userEvent.click(screen.getByLabelText("Custom accent colour"));
    fireEvent.change(screen.getByLabelText("Accent colour"), {
      target: { value: "#7f6df2" },
    });
    await userEvent.type(screen.getByLabelText("Text font"), "Georgia");
    await userEvent.click(screen.getByLabelText("wide"));

    // Assert
    await waitFor(() => expect(saved).toHaveLength(5));
    expect(saved[0]).toMatchObject({ fontSize: 20, accentColor: "" });
    expect(saved[4]).toEqual({
      fontSize: 20,
      accentColor: "#7f6df2",
      textFont: "Georgia",
      monospaceFont: "",
      interfaceFont: "",
      enabledSnippets: ["wide"],
      snippets: ["dark", "wide"],
    });
    await waitFor(() =>
      expect(useAppearance.getState().snippetCss).toBe("/* wide */"),
    );
  });

  it("offers only the theme when no vault is open", async () => {
    // Arrange
    useVault.setState({ vault: null });

    // Act
    await renderSettings();

    // Assert
    expect(screen.getByLabelText("Theme")).toBeInTheDocument();
    expect(screen.queryByLabelText("Text font")).not.toBeInTheDocument();
  });
});
