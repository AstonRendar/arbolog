import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useReveal } from "../notes/store/revealStore";
import { useSearch } from "../notes/store/searchStore";
import { useVault } from "../notes/store/vaultStore";
import type { PropertyView } from "../shared/bindings/PropertyView";
import { createI18n } from "../shared/i18n";
import { resetStores } from "../shared/testing/resetStores";
import { givenAScreenOf } from "../shared/testing/screenWidth";
import { Panes } from "./Panes";
import { SidePanel } from "./SidePanel";
import { hasSidePanel } from "./sidePanelStore";

type Written = { content: string; properties: PropertyView[] };

describe("side panel", () => {
  let written: Written[];

  beforeEach(() => {
    resetStores();
    written = [];
    mockIPC((command, args) => {
      const values = (args ?? {}) as Record<string, unknown>;
      switch (command) {
        case "notes_open_vault":
          return { path: "/vaults/work", name: "work" };
        case "notes_read_note":
          return `text of ${values.path as string}`;
        case "notes_read_properties":
          return {
            properties: [
              { key: "status", value: { type: "text", value: "draft" } },
            ],
            bodyStart: 0,
            valid: true,
          };
        case "notes_write_properties":
          written.push(values as Written);
          return values.content;
        case "notes_get_editor_settings":
          return { spellcheck: true, vimMode: false, livePreview: true };
        default:
          return [];
      }
    });
  });

  afterEach(async () => {
    cleanup();
    await act(async () => {});
    clearMocks();
    vi.unstubAllGlobals();
  });

  it("starts with the properties of the open note", async () => {
    // Arrange
    await openNote("A.md");

    // Act
    const panel = screen.getByRole("tabpanel", { name: "Properties" });

    // Assert
    expect(
      await within(panel).findByRole("combobox", { name: "status" }),
    ).toHaveValue("draft");
  });

  it("opens on the tab chosen last", async () => {
    // Arrange
    await openNote("A.md");
    await userEvent.click(screen.getByRole("tab", { name: "Outline" }));
    cleanup();

    // Act
    await openNote("A.md");

    // Assert
    expect(screen.getByRole("tab", { name: "Outline" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("opens over the note from its button and closes when tapping outside", async () => {
    // Arrange
    await openNote("A.md");
    const button = screen.getByRole("button", { name: "Show side panel" });

    // Act
    await userEvent.click(button);
    const opened = panel().dataset.open;
    await userEvent.click(screen.getByTestId("side-panel-backdrop"));

    // Assert
    expect(opened).toBe("true");
    expect(panel()).toHaveAttribute("data-open", "false");
    expect(screen.queryByTestId("side-panel-backdrop")).toBeNull();
  });

  it("stays open when Escape only stops naming a property", async () => {
    // Arrange
    givenAScreenOf(412);
    await openNote("A.md");
    await userEvent.click(
      screen.getByRole("button", { name: "Show side panel" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Add property" }),
    );
    const field = screen.getByRole("combobox", { name: "Property name" });

    // Act
    await userEvent.keyboard("{Escape}");
    const afterOne = [field.isConnected, panel().dataset.open];
    await userEvent.keyboard("{Escape}");

    // Assert
    expect(afterOne).toEqual([false, "true"]);
    expect(panel()).toHaveAttribute("data-open", "false");
  });

  it("gets out of the way when another note or a place in this one is chosen", async () => {
    // Arrange
    await openNote("A.md");
    const button = screen.getByRole("button", { name: "Show side panel" });

    // Act
    await userEvent.click(button);
    act(() => useReveal.getState().reveal(3, 0));
    const afterRevealing = panel().dataset.open;
    await userEvent.click(button);
    await act(async () => useVault.getState().select("B.md"));

    // Assert
    expect(afterRevealing).toBe("false");
    expect(panel()).toHaveAttribute("data-open", "false");
  });

  it("gets out of the way of the search it starts", async () => {
    // Arrange
    await openNote("A.md");
    await userEvent.click(
      screen.getByRole("button", { name: "Show side panel" }),
    );

    // Act
    act(() => useSearch.getState().show("#saga"));

    // Assert
    expect(panel()).toHaveAttribute("data-open", "false");
  });

  it("offers no side panel for images and bases", async () => {
    // Arrange
    await openNote("A.md");

    // Act
    await act(async () => useVault.getState().select("photo.png"));

    // Assert
    expect(
      screen.queryByRole("button", { name: "Show side panel" }),
    ).not.toBeInTheDocument();
    expect(hasSidePanel("books.base")).toBe(false);
  });

  it("saves the field being edited in its note when another pane is tapped", async () => {
    // Arrange
    await openNote("A.md");
    await act(async () => useVault.getState().split("row", "A.md"));
    await act(async () => useVault.getState().select("B.md"));
    const status = await screen.findByRole("combobox", { name: "status" });
    await waitFor(() => expect(status).toBeInTheDocument());

    // Act
    await userEvent.clear(status);
    await userEvent.type(status, "done");
    const other = screen
      .getAllByRole("heading", { level: 1 })
      .find((heading) => heading.textContent === "A") as HTMLElement;
    await userEvent.click(other);

    // Assert
    await waitFor(() => expect(written).toHaveLength(1));
    expect(written[0]).toEqual({
      content: "text of B.md",
      properties: [{ key: "status", value: { type: "text", value: "done" } }],
    });
  });

  function panel(): HTMLElement {
    return screen.getByRole("complementary");
  }

  async function openNote(path: string) {
    const i18n = await createI18n("en");
    await act(async () => {
      await useVault.getState().open("/vaults/work");
      useVault.getState().select(path);
    });
    await act(async () => {
      render(
        <I18nextProvider i18n={i18n}>
          <Shell />
        </I18nextProvider>,
      );
    });
  }
});

function Shell() {
  const selected = useVault((state) => state.selected);
  return (
    <>
      <Panes />
      {hasSidePanel(selected) && <SidePanel path={selected} />}
    </>
  );
}
