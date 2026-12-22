import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useAppearance } from "../notes/store/appearanceStore";
import { useFilesAndLinks } from "../notes/store/filesAndLinksStore";
import { createI18n } from "../shared/i18n";
import { resetStores } from "../shared/testing/resetStores";
import { Workspace } from "./Workspace";

type Call = { command: string; args: Record<string, unknown> };

describe("saving a vault to GitHub", () => {
  let calls: Call[];
  let credentialKind: string;
  let remote: string | null;
  let oversized: string[];
  let publication: () => Promise<unknown>;

  beforeEach(() => {
    resetStores();
    calls = [];
    credentialKind = "github_session";
    remote = null;
    oversized = [];
    publication = () => {
      remote = "https://git.example.com/me/work.git";
      return Promise.resolve({
        fullName: "me/work",
        url: remote,
        private: true,
      });
    };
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

  it("creates a private repository named after the vault and uploads it", async () => {
    // Arrange
    await openVault();
    await openDialog();
    expect(
      await screen.findByText("3 files will be uploaded."),
    ).toBeInTheDocument();

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Create and upload" }),
    );

    // Assert
    expect(
      await screen.findByText("“me/work” is now on GitHub."),
    ).toBeInTheDocument();
    expect(argsOf("sync_publish_vault")).toEqual([
      { name: "work", private: true },
    ]);
    expect(argsOf("sync_synchronize")).toHaveLength(1);
    expect(
      screen.queryByRole("button", { name: "Save to GitHub" }),
    ).not.toBeInTheDocument();
  });

  it("warns before making the notes public", async () => {
    // Arrange
    await openVault();
    await openDialog();

    // Act
    await userEvent.click(await screen.findByRole("checkbox"));

    // Assert
    expect(screen.getByText(/Anyone on the internet/)).toBeInTheDocument();
  });

  it("asks to sign in when there is no account", async () => {
    // Arrange
    credentialKind = "none";
    localStorage.setItem("arbolog:without-github", "true");
    await openVault();

    // Act
    await openDialog();

    // Assert
    expect(
      await screen.findByRole("button", { name: "Sign in with GitHub" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Create and upload" }),
    ).not.toBeInTheDocument();
  });

  it("names the files GitHub would refuse", async () => {
    // Arrange
    oversized = ["video.mp4"];
    await openVault();

    // Act
    await openDialog();

    // Assert
    expect(await screen.findByText("video.mp4")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Create and upload" }),
    ).toBeDisabled();
  });

  it("keeps the dialog open when the name is taken", async () => {
    // Arrange
    publication = () =>
      Promise.reject({ code: "repository_name_taken", params: {} });
    await openVault();
    await openDialog();

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Create and upload" }),
    );

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You already have a repository with that name.",
    );
    expect(screen.getByLabelText("Repository name")).toHaveValue("work");
    expect(argsOf("sync_synchronize")).toEqual([]);
  });

  it("opens GitHub to accept the permission that is missing", async () => {
    // Arrange
    publication = () =>
      Promise.reject({ code: "repository_creation_not_allowed", params: {} });
    await openVault();
    await openDialog();
    await userEvent.click(
      await screen.findByRole("button", { name: "Create and upload" }),
    );

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Allow on GitHub" }),
    );

    // Assert
    await waitFor(() =>
      expect(argsOf("plugin:opener|open_url")).toMatchObject([
        { url: "https://github.example.com/apps/arbolog/installations/new" },
      ]),
    );
  });

  it("does not offer it when the vault already has a repository", async () => {
    // Arrange
    remote = "https://git.example.com/me/work.git";

    // Act
    await openVault();

    // Assert
    expect(
      await screen.findByRole("button", { name: "Sync now" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Save to GitHub" }),
    ).not.toBeInTheDocument();
  });

  it("continues on GitHub after creating a vault", async () => {
    // Arrange
    await renderWorkspace();
    await userEvent.click(
      await screen.findByRole("button", { name: "Create vault" }),
    );

    // Act
    await userEvent.type(
      screen.getByRole("textbox", { name: "Vault name" }),
      "Mis notas{Enter}",
    );

    // Assert
    expect(await screen.findByLabelText("Repository name")).toHaveValue(
      "Mis-notas",
    );
  });

  it("can create a vault only on this device", async () => {
    // Arrange
    await renderWorkspace();
    await userEvent.click(
      await screen.findByRole("button", { name: "Create vault" }),
    );
    await userEvent.click(
      screen.getByRole("checkbox", { name: "Save it to GitHub too" }),
    );

    // Act
    await userEvent.type(
      screen.getByRole("textbox", { name: "Vault name" }),
      "Journal{Enter}",
    );

    // Assert
    expect(await screen.findByTestId("app-shell")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  async function renderWorkspace() {
    const i18n = await createI18n("en");
    render(<Workspace i18n={i18n} />);
  }

  async function openVault() {
    await renderWorkspace();
    await userEvent.click(await screen.findByRole("button", { name: /^work/ }));
    await screen.findByTestId("app-shell");
  }

  async function openDialog() {
    await userEvent.click(
      await screen.findByRole("button", { name: "Save to GitHub" }),
    );
    await screen.findByRole("dialog", { name: "Save to GitHub" });
  }

  function argsOf(command: string) {
    return calls
      .filter((call) => call.command === command)
      .map((call) => call.args);
  }

  function respond(command: string, args: Record<string, unknown>) {
    switch (command) {
      case "app_capabilities":
        return {
          canOpenFolders: true,
          canPrint: true,
          canOpenWindows: true,
          managedVaultsFolder: null,
          version: "0.9.0",
          system: "macos aarch64",
        };
      case "preferences_get":
        return {
          locale: "en",
          theme: "system",
          autoSyncMinutes: 5,
          syncMode: "automatic",
          knownVaults: ["/vaults/work"],
          recentCommands: [],
        };
      case "plugin:dialog|open":
        return "/vaults";
      case "notes_open_vault":
        return { path: args.path, name: String(args.path).split("/").pop() };
      case "notes_create_vault":
        return { path: `${args.parent}/${args.name}`, name: args.name };
      case "notes_get_editor_settings":
        return { spellcheck: true, vimMode: false, livePreview: true };
      case "notes_get_files_and_links":
        return useFilesAndLinks.getInitialState();
      case "notes_get_appearance":
        return useAppearance.getInitialState();
      case "notes_list_entries":
      case "notes_get_hotkeys":
      case "notes_get_pinned_commands":
      case "notes_list_bookmarks":
        return [];
      case "sync_get_credential_kind":
        return credentialKind;
      case "sync_preview_publication":
        return { files: 3, oversized };
      case "sync_publish_vault":
        return publication();
      case "sync_list_authorized_repositories":
        return {
          repositories: [],
          manageUrl:
            "https://github.example.com/apps/arbolog/installations/new",
        };
      case "sync_get_status":
        return {
          isRepository: remote !== null,
          branch: remote === null ? null : "main",
          remote,
          pendingChanges: 0,
          ahead: 0,
          behind: 0,
        };
      default:
        return null;
    }
  }
});
