import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useEditor } from "../notes/store/editorStore";
import { createI18n } from "../shared/i18n";
import { resetStores } from "../shared/testing/resetStores";
import { SidePanel } from "./SidePanel";

describe("side panel", () => {
  beforeEach(() => {
    resetStores();
    useEditor.setState({ path: "A.md", saved: "# A\n", draft: "# A\n" });
    mockIPC(() => []);
  });

  afterEach(async () => {
    cleanup();
    await act(async () => {});
    clearMocks();
  });

  it("opens on the tab chosen last", async () => {
    // Arrange
    await renderPanel();
    await userEvent.click(screen.getByRole("tab", { name: "Outline" }));
    cleanup();

    // Act
    await renderPanel();

    // Assert
    expect(screen.getByRole("tab", { name: "Outline" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  async function renderPanel() {
    const i18n = await createI18n("en");
    await act(async () => {
      render(
        <I18nextProvider i18n={i18n}>
          <SidePanel path="A.md" />
        </I18nextProvider>,
      );
    });
  }
});
