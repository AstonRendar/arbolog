import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthorizedRepositoriesView } from "../../shared/bindings/AuthorizedRepositoriesView";
import type { CredentialKindView } from "../../shared/bindings/CredentialKindView";
import { createI18n } from "../../shared/i18n";
import { resetStores } from "../../shared/testing/resetStores";
import { GitHubAccount } from "./GitHubAccount";
import { RepositoryPicker } from "./RepositoryPicker";

type Call = { command: string; args: Record<string, unknown> };

const MANAGE_URL = "https://github.example.com/apps/arbolog/installations/new";

describe("signing in with GitHub", () => {
  let calls: Call[];
  let kind: CredentialKindView;
  let listing: AuthorizedRepositoriesView;

  beforeEach(() => {
    resetStores();
    calls = [];
    kind = "none";
    listing = {
      repositories: [
        {
          fullName: "team/notes",
          url: "https://git.example.com/team/notes.git",
          private: true,
        },
        {
          fullName: "team/recipes",
          url: "https://git.example.com/team/recipes.git",
          private: false,
        },
      ],
      manageUrl: MANAGE_URL,
    };
    mockIPC((command, args) => {
      calls.push({ command, args: (args ?? {}) as Record<string, unknown> });
      switch (command) {
        case "sync_get_credential_kind":
          return kind;
        case "sync_start_sign_in":
          return {
            userCode: "WDJB-MJHT",
            verificationUri: "https://github.example.com/login/device",
            intervalSeconds: 5,
            expiresInSeconds: 900,
          };
        case "sync_poll_sign_in":
          return { status: "pending" };
        case "sync_list_authorized_repositories":
          return listing;
        default:
          return null;
      }
    });
  });

  afterEach(async () => {
    cleanup();
    await new Promise((resolve) => setTimeout(resolve, 0));
    clearMocks();
  });

  it("shows the code to enter, copies it and opens GitHub", async () => {
    // Arrange
    await renderWith(<GitHubAccount />);
    userEvent.setup();

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Sign in with GitHub" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Copy code and open GitHub" }),
    );

    // Assert
    expect(screen.getByText("WDJB-MJHT")).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe("WDJB-MJHT");
    expect(called("plugin:opener|open_url")).toEqual([
      expect.objectContaining({
        url: "https://github.example.com/login/device",
      }),
    ]);
  });

  it("opens GitHub even when the code cannot be copied", async () => {
    // Arrange
    await renderWith(<GitHubAccount />);
    userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
      new Error("not allowed"),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Sign in with GitHub" }),
    );

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Copy code and open GitHub" }),
    );

    // Assert
    await waitFor(() =>
      expect(called("plugin:opener|open_url")).toHaveLength(1),
    );
  });

  it("goes back to the sign-in button when cancelled", async () => {
    // Arrange
    await renderWith(<GitHubAccount />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Sign in with GitHub" }),
    );

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Cancel" }),
    );

    // Assert
    expect(
      screen.getByRole("button", { name: "Sign in with GitHub" }),
    ).toBeInTheDocument();
  });

  it("offers to sign out once signed in", async () => {
    // Arrange
    kind = "github_session";
    await renderWith(<GitHubAccount />);

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Sign out" }),
    );

    // Assert
    await waitFor(() => expect(called("sync_sign_out")).toHaveLength(1));
    expect(
      await screen.findByRole("button", { name: "Sign in with GitHub" }),
    ).toBeInTheDocument();
  });

  it("lists the repositories Arbolog may reach and picks one", async () => {
    // Arrange
    const picked: string[] = [];
    await renderWith(
      <RepositoryPicker selected="" onPick={(url) => picked.push(url)} />,
    );

    // Act
    await userEvent.type(
      await screen.findByRole("searchbox", { name: "Filter repositories" }),
      "reci",
    );
    await userEvent.click(
      screen.getByRole("option", { name: /team\/recipes/ }),
    );

    // Assert
    expect(screen.queryByText("team/notes")).not.toBeInTheDocument();
    expect(picked).toEqual(["https://git.example.com/team/recipes.git"]);
  });

  it("sends the user to GitHub when Arbolog may reach no repository", async () => {
    // Arrange
    listing = { repositories: [], manageUrl: MANAGE_URL };
    await renderWith(<RepositoryPicker selected="" onPick={() => {}} />);

    // Act
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Choose repositories on GitHub",
      }),
    );

    // Assert
    expect(
      screen.getByText(/Arbolog cannot reach any repository yet/),
    ).toBeInTheDocument();
    expect(called("plugin:opener|open_url")).toEqual([
      expect.objectContaining({ url: MANAGE_URL }),
    ]);
  });

  it("reloads the repositories on demand", async () => {
    // Arrange
    await renderWith(<RepositoryPicker selected="" onPick={() => {}} />);

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Reload" }),
    );

    // Assert
    await waitFor(() =>
      expect(called("sync_list_authorized_repositories")).toHaveLength(2),
    );
  });

  async function renderWith(element: React.ReactElement) {
    const i18n = await createI18n("en");
    render(<I18nextProvider i18n={i18n}>{element}</I18nextProvider>);
  }

  function called(command: string) {
    return calls
      .filter((call) => call.command === command)
      .map((call) => call.args);
  }
});
