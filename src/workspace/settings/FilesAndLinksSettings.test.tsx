import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useFilesAndLinks } from "../../notes/store/filesAndLinksStore";
import { createI18n } from "../../shared/i18n";
import { resetStores } from "../../shared/testing/resetStores";
import { FilesAndLinksSettings } from "./FilesAndLinksSettings";

describe("FilesAndLinksSettings", () => {
  let saved: unknown[];

  beforeEach(() => {
    resetStores();
    saved = [];
    mockIPC((command, args) => {
      if (command === "notes_set_files_and_links") {
        saved.push((args as { settings: unknown }).settings);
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
        <FilesAndLinksSettings />
      </I18nextProvider>,
    );
  }

  it("shows the vault's settings", async () => {
    // Arrange
    useFilesAndLinks.setState({
      newFileLocation: "folder",
      newFileFolder: "Inbox",
      markdownLinks: true,
      excluded: ["Archive/", "*.pdf"],
    });

    // Act
    await renderSettings();

    // Assert
    expect(screen.getByLabelText("Folder for new notes")).toHaveValue("Inbox");
    expect(screen.getByLabelText("Use [[Wikilinks]]")).not.toBeChecked();
    expect(screen.getByLabelText("Excluded files")).toHaveValue(
      "Archive/\n*.pdf",
    );
  });

  it("saves each change as it is made", async () => {
    // Arrange
    await renderSettings();

    // Act
    await userEvent.selectOptions(
      screen.getByLabelText("New link format"),
      "relative",
    );
    await userEvent.click(screen.getByLabelText("Use [[Wikilinks]]"));
    await userEvent.type(
      screen.getByLabelText("Excluded files"),
      "Archive/{enter} {enter}*.pdf",
    );
    await userEvent.selectOptions(
      screen.getByLabelText("Deleted files"),
      "local",
    );

    // Assert
    await waitFor(() => expect(saved).toHaveLength(4));
    expect(saved[0]).toMatchObject({
      linkFormat: "relative",
      markdownLinks: false,
    });
    expect(saved[3]).toEqual({
      newFileLocation: "root",
      newFileFolder: "",
      linkFormat: "relative",
      markdownLinks: true,
      attachmentFolder: "/",
      excluded: ["Archive/", "*.pdf"],
      trash: "local",
    });
    expect(useFilesAndLinks.getState().trash).toBe("local");
  });

  it("waits for the folder before sending new notes to one", async () => {
    // Arrange
    await renderSettings();

    // Act
    await userEvent.selectOptions(
      screen.getByLabelText("Default location for new notes"),
      "folder",
    );
    const beforeTheFolder = [...saved];
    await userEvent.type(
      screen.getByLabelText("Folder for new notes"),
      "Inbox",
    );
    await userEvent.tab();

    // Assert
    expect(beforeTheFolder).toEqual([]);
    await waitFor(() =>
      expect(saved).toMatchObject([
        { newFileLocation: "folder", newFileFolder: "Inbox" },
      ]),
    );
  });
});
