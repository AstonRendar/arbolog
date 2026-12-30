import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CapabilitiesView } from "../shared/bindings/CapabilitiesView";
import type { RemoteBranchesView } from "../shared/bindings/RemoteBranchesView";
import { createI18n } from "../shared/i18n";
import { resetStores } from "../shared/testing/resetStores";
import { Workspace } from "./Workspace";

type Call = { command: string; args: Record<string, unknown> };

const DESKTOP: CapabilitiesView = {
  canOpenFolders: true,
  canPrint: true,
  canOpenWindows: true,
  managedVaultsFolder: null,
  version: "0.9.0",
  system: "macos aarch64",
};
const MOBILE: CapabilitiesView = {
  canOpenFolders: false,
  canPrint: false,
  canOpenWindows: false,
  managedVaultsFolder: "/data/arbolog/vaults",
  version: "0.9.0",
  system: "macos aarch64",
};

describe("welcome screen on each platform", () => {
  let calls: Call[];
  let capabilities: CapabilitiesView;
  let cloneFinishes: () => Promise<void>;
  let remoteBranches: () => Promise<RemoteBranchesView>;
  let knownVaults: string[];
  let credentialKind: string;

  beforeEach(() => {
    resetStores();
    calls = [];
    capabilities = DESKTOP;
    cloneFinishes = () => Promise.resolve();
    remoteBranches = () =>
      Promise.resolve({ default: "main", branches: ["main"] });
    knownVaults = [];
    credentialKind = "none";
    localStorage.setItem("arbolog:without-github", "true");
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

  it("hides opening arbitrary folders on mobile", async () => {
    // Arrange
    capabilities = MOBILE;

    // Act
    await renderWorkspace();

    // Assert
    expect(
      await screen.findByRole("button", { name: "Create vault" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Open folder" }),
    ).not.toBeInTheDocument();
  });

  it("creates mobile vaults in the app storage", async () => {
    // Arrange
    capabilities = MOBILE;
    await renderWorkspace();

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Create vault" }),
    );
    await userEvent.type(screen.getByRole("textbox"), "Journal{Enter}");

    // Assert
    await waitFor(() =>
      expect(called("notes_create_vault")).toEqual([
        { parent: "/data/arbolog/vaults", name: "Journal" },
      ]),
    );
  });

  it("clones mobile vaults into the app storage without asking for a folder", async () => {
    // Arrange
    capabilities = MOBILE;
    await renderWorkspace();
    await userEvent.click(
      await screen.findByRole("button", { name: "Clone repository" }),
    );

    // Act
    await userEvent.type(
      screen.getByLabelText("Repository address"),
      "https://git.example.com/notes.git{Enter}",
    );

    // Assert
    await waitFor(() =>
      expect(called("sync_clone_repository")).toEqual([
        {
          url: "https://git.example.com/notes.git",
          branch: null,
          parent: "/data/arbolog/vaults",
        },
      ]),
    );
    expect(called("plugin:dialog|open")).toEqual([]);
  });

  it("clones a repository picked from the ones Arbolog may reach", async () => {
    // Arrange
    capabilities = MOBILE;
    credentialKind = "github_session";
    await renderWorkspace();
    await userEvent.click(
      await screen.findByRole("button", { name: "Clone repository" }),
    );

    // Act
    await userEvent.click(
      await screen.findByRole("option", { name: /team\/notes/ }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Clone" }));

    // Assert
    await waitFor(() =>
      expect(called("sync_clone_repository")).toEqual([
        {
          url: "https://git.example.com/team/notes.git",
          branch: null,
          parent: "/data/arbolog/vaults",
        },
      ]),
    );
  });

  it("asks which branch to clone when the repository has several", async () => {
    // Arrange
    capabilities = MOBILE;
    remoteBranches = () =>
      Promise.resolve({ default: "main", branches: ["develop", "main"] });
    await submitCloneForm();

    // Act
    const picker = await screen.findByRole("dialog", {
      name: "Which branch do you want to clone?",
    });
    const offered = within(picker)
      .getAllByRole("option")
      .map((option) => option.textContent);
    await userEvent.click(within(picker).getByText("develop"));

    // Assert
    expect(offered).toEqual(["maindefault", "develop"]);
    await waitFor(() =>
      expect(called("sync_clone_repository")).toEqual([
        {
          url: "https://git.example.com/notes.git",
          branch: "develop",
          parent: "/data/arbolog/vaults",
        },
      ]),
    );
  });

  it("goes back to the form when no branch is chosen", async () => {
    // Arrange
    capabilities = MOBILE;
    remoteBranches = () =>
      Promise.resolve({ default: "main", branches: ["develop", "main"] });
    await submitCloneForm();
    await screen.findByRole("dialog");

    // Act
    await userEvent.keyboard("{Escape}");

    // Assert
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Repository address")).toHaveValue(
      "https://git.example.com/notes.git",
    );
    expect(called("sync_clone_repository")).toEqual([]);
  });

  it("does not clone when the repository cannot be reached", async () => {
    // Arrange
    capabilities = MOBILE;
    remoteBranches = () => Promise.reject({ code: "network", params: {} });

    // Act
    await submitCloneForm();

    // Assert
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(called("sync_clone_repository")).toEqual([]);
  });

  it("offers to sign in with GitHub before cloning", async () => {
    // Arrange
    capabilities = MOBILE;
    await renderWorkspace();

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Clone repository" }),
    );

    // Assert
    expect(
      await screen.findByRole("button", { name: "Sign in with GitHub" }),
    ).toBeInTheDocument();
    expect(called("sync_list_authorized_repositories")).toEqual([]);
  });

  it("blocks the screen with a progress message while cloning", async () => {
    // Arrange
    capabilities = MOBILE;
    cloneFinishes = () => new Promise(() => undefined);
    await renderWorkspace();
    await userEvent.click(
      await screen.findByRole("button", { name: "Clone repository" }),
    );

    // Act
    await userEvent.type(
      screen.getByLabelText("Repository address"),
      "https://git.example.com/notes.git{Enter}",
    );

    // Assert
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Cloning the repository…",
    );
    expect(screen.getByRole("main")).toHaveAttribute("inert");
  });

  it("unblocks the screen when cloning fails", async () => {
    // Arrange
    capabilities = MOBILE;
    cloneFinishes = () => Promise.reject({ code: "network", params: {} });
    await renderWorkspace();
    await userEvent.click(
      await screen.findByRole("button", { name: "Clone repository" }),
    );

    // Act
    await userEvent.type(
      screen.getByLabelText("Repository address"),
      "https://git.example.com/notes.git{Enter}",
    );

    // Assert
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("main")).not.toHaveAttribute("inert");
  });

  it("deletes a vault from the device after confirming", async () => {
    // Arrange
    capabilities = MOBILE;
    knownVaults = ["/data/arbolog/vaults/journal", "/data/arbolog/vaults/work"];
    await renderWorkspace();
    await userEvent.click(
      await screen.findByRole("button", { name: "My vaults" }),
    );

    // Act
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Delete journal from this device",
      }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    // Assert
    await waitFor(() =>
      expect(called("notes_delete_vault")).toEqual([
        { path: "/data/arbolog/vaults/journal" },
      ]),
    );
    await waitFor(() =>
      expect(screen.queryByText("journal")).not.toBeInTheDocument(),
    );
    expect(screen.getAllByText("work")).not.toHaveLength(0);
  });

  it("keeps the vault when the deletion is cancelled", async () => {
    // Arrange
    capabilities = MOBILE;
    knownVaults = ["/data/arbolog/vaults/journal"];
    await renderWorkspace();
    await userEvent.click(
      await screen.findByRole("button", { name: "My vaults" }),
    );

    // Act
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Delete journal from this device",
      }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    // Assert
    expect(called("notes_delete_vault")).toEqual([]);
    expect(await screen.findAllByText("journal")).not.toHaveLength(0);
  });

  it("starts by offering to connect GitHub", async () => {
    // Arrange
    localStorage.clear();

    // Act
    await renderWorkspace();

    // Assert
    expect(
      await screen.findByRole("button", { name: "Connect with GitHub" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Create vault" }),
    ).not.toBeInTheDocument();
  });

  it("shows the code to enter on GitHub when connecting", async () => {
    // Arrange
    localStorage.clear();
    await renderWorkspace();

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Connect with GitHub" }),
    );

    // Assert
    expect(await screen.findByText("ABCD-1234")).toBeInTheDocument();
  });

  it("takes to GitHub those who have no account", async () => {
    // Arrange
    localStorage.clear();
    await renderWorkspace();

    // Act
    await userEvent.click(
      await screen.findByRole("button", {
        name: "No account? Create one for free",
      }),
    );

    // Assert
    await waitFor(() =>
      expect(called("plugin:opener|open_url")).toMatchObject([
        { url: "https://github.com/signup" },
      ]),
    );
  });

  it("remembers that someone continues without GitHub", async () => {
    // Arrange
    localStorage.clear();
    await renderWorkspace();

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Continue without GitHub" }),
    );
    cleanup();
    await renderWorkspace();

    // Assert
    expect(
      await screen.findByRole("button", { name: "Create vault" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Connect with GitHub" }),
    ).not.toBeInTheDocument();
  });

  it("goes straight to the vaults with an account", async () => {
    // Arrange
    localStorage.clear();
    credentialKind = "github_session";

    // Act
    await renderWorkspace();

    // Assert
    expect(
      await screen.findByRole("button", { name: "Create vault" }),
    ).toBeInTheDocument();
  });

  it("shows only the five vaults used last", async () => {
    // Arrange
    knownVaults = ["a", "b", "c", "d", "e", "f"].map(
      (name) => `/Users/example/${name}`,
    );

    // Act
    await renderWorkspace();

    // Assert
    expect(
      await screen.findByRole("button", { name: /^e/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^f/ }),
    ).not.toBeInTheDocument();
  });

  it("never deletes folders on desktop", async () => {
    // Arrange
    knownVaults = ["/Users/example/journal"];

    // Act
    await renderWorkspace();

    // Assert
    expect(await screen.findByText("journal")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /from this device/ }),
    ).not.toBeInTheDocument();
  });

  it("lists the vault just closed among the recent ones", async () => {
    // Arrange
    await renderWorkspace();
    await userEvent.click(
      await screen.findByRole("button", { name: "Create vault" }),
    );
    await userEvent.type(screen.getByRole("textbox"), "Journal{Enter}");

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Close vault" }),
    );

    // Assert
    expect(await screen.findByText("Journal")).toBeInTheDocument();
  });

  it("asks where to create a vault on desktop", async () => {
    // Arrange
    await renderWorkspace();

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Create vault" }),
    );
    await userEvent.type(screen.getByRole("textbox"), "Journal{Enter}");

    // Assert
    await waitFor(() =>
      expect(called("notes_create_vault")).toEqual([
        { parent: "/Users/example/Documents", name: "Journal" },
      ]),
    );
  });

  it("lets the token be stored before any vault is open", async () => {
    // Arrange
    capabilities = MOBILE;
    await renderWorkspace();

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Settings" }),
    );
    await userEvent.click(screen.getByRole("tab", { name: "GitHub" }));
    await userEvent.type(
      screen.getByLabelText("Or paste a GitHub token"),
      "token-123{Enter}",
    );

    // Assert
    await waitFor(() =>
      expect(called("sync_store_access_token")).toEqual([
        { token: "token-123" },
      ]),
    );
    expect(called("sync_get_status")).toEqual([]);
  });

  it("shows the version of the app in the general settings", async () => {
    // Arrange
    await renderWorkspace();

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Settings" }),
    );

    // Assert
    expect(screen.getByRole("tabpanel", { name: "General" })).toHaveTextContent(
      "Version 0.9.0",
    );
  });

  it("does not offer repository settings without an open vault", async () => {
    // Arrange
    await renderWorkspace();

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Settings" }),
    );
    await userEvent.click(screen.getByRole("tab", { name: "GitHub" }));

    // Assert
    expect(
      screen.queryByRole("button", { name: "Version this folder" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Remote repository"),
    ).not.toBeInTheDocument();
  });

  async function submitCloneForm() {
    await renderWorkspace();
    await userEvent.click(
      await screen.findByRole("button", { name: "Clone repository" }),
    );
    await userEvent.type(
      screen.getByLabelText("Repository address"),
      "https://git.example.com/notes.git{Enter}",
    );
  }

  async function renderWorkspace() {
    const i18n = await createI18n("en");
    render(<Workspace i18n={i18n} />);
  }

  function called(command: string) {
    return calls
      .filter((call) => call.command === command)
      .map((call) => call.args);
  }

  function respond(command: string, args: Record<string, unknown>) {
    switch (command) {
      case "app_capabilities":
        return capabilities;
      case "preferences_get":
        return {
          locale: "en",
          theme: "system",
          autoSyncMinutes: 5,
          syncMode: "automatic",
          knownVaults,
        };
      case "notes_list_vaults":
        return knownVaults.map((path) => ({
          path,
          name: path.split("/").pop(),
          remote: null,
          missing: false,
        }));
      case "notes_delete_vault":
        knownVaults = knownVaults.filter((path) => path !== args.path);
        return {
          locale: "en",
          theme: "system",
          autoSyncMinutes: 5,
          syncMode: "automatic",
          knownVaults,
        };
      case "plugin:dialog|open":
        return "/Users/example/Documents";
      case "notes_create_vault":
        knownVaults = [`${args.parent}/${args.name}`, ...knownVaults];
        return { path: `${args.parent}/${args.name}`, name: args.name };
      case "sync_list_remote_branches":
        return remoteBranches();
      case "sync_clone_repository":
        return cloneFinishes().then(() => ({
          path: `${args.parent}/notes`,
          name: "notes",
        }));
      case "notes_list_entries":
      case "notes_find_backlinks":
      case "notes_find_unlinked_mentions":
      case "sync_list_note_history":
        return [];
      case "sync_has_access_token":
        return false;
      case "sync_start_sign_in":
        return {
          userCode: "ABCD-1234",
          verificationUri: "https://github.example.com/login/device",
          intervalSeconds: 60,
        };
      case "sync_get_credential_kind":
        return credentialKind;
      case "sync_list_authorized_repositories":
        return {
          repositories: [
            {
              fullName: "team/notes",
              url: "https://git.example.com/team/notes.git",
              private: true,
            },
          ],
          manageUrl:
            "https://github.example.com/apps/arbolog/installations/new",
        };
      case "preferences_update":
        return {
          locale: "en",
          theme: "system",
          autoSyncMinutes: 5,
          syncMode: "automatic",
          knownVaults: [],
        };
      case "sync_get_status":
        return {
          isRepository: false,
          branch: null,
          remote: null,
          pendingChanges: 0,
          ahead: 0,
          behind: 0,
        };
      default:
        return null;
    }
  }
});
