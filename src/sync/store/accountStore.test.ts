import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SignInProgressView } from "../../shared/bindings/SignInProgressView";
import { resetStores } from "../../shared/testing/resetStores";
import { useNotifications } from "../../shared/ui/notificationStore";
import { useAccount } from "./accountStore";

describe("GitHub account", () => {
  let calls: string[];
  let polls: (SignInProgressView | Error)[];

  beforeEach(() => {
    resetStores();
    vi.useFakeTimers();
    calls = [];
    polls = [];
    mockIPC((command) => {
      calls.push(command);
      switch (command) {
        case "sync_get_credential_kind":
          return "personal_token";
        case "sync_start_sign_in":
          return {
            userCode: "WDJB-MJHT",
            verificationUri: "https://github.example.com/login/device",
            intervalSeconds: 5,
            expiresInSeconds: 900,
          };
        case "sync_poll_sign_in": {
          const next = polls.shift() ?? { status: "pending" };
          if (next instanceof Error) {
            return Promise.reject({ code: "sign_in_denied", params: {} });
          }
          return next;
        }
        default:
          return null;
      }
    });
  });

  afterEach(() => {
    useAccount.getState().cancelSignIn();
    vi.useRealTimers();
    clearMocks();
  });

  it("reads which credential is stored", async () => {
    // Arrange
    const account = useAccount.getState();

    // Act
    await account.load();

    // Assert
    expect(useAccount.getState().kind).toBe("personal_token");
  });

  it("polls GitHub at its interval until the user authorizes Arbolog", async () => {
    // Arrange
    polls = [{ status: "pending" }, { status: "signedIn" }];

    // Act
    await useAccount.getState().startSignIn();
    const shown = useAccount.getState().signIn?.userCode;
    await vi.advanceTimersByTimeAsync(4_999);
    const pollsBeforeInterval = count("sync_poll_sign_in");
    await vi.advanceTimersByTimeAsync(10_001);

    // Assert
    expect(shown).toBe("WDJB-MJHT");
    expect(pollsBeforeInterval).toBe(0);
    expect(count("sync_poll_sign_in")).toBe(2);
    expect(useAccount.getState()).toMatchObject({
      kind: "github_session",
      signIn: null,
    });
  });

  it("waits longer when GitHub asks to slow down", async () => {
    // Arrange
    polls = [
      { status: "slowDown", intervalSeconds: 10 },
      { status: "signedIn" },
    ];

    // Act
    await useAccount.getState().startSignIn();
    await vi.advanceTimersByTimeAsync(5_000);
    await vi.advanceTimersByTimeAsync(9_000);
    const pollsBeforeNewInterval = count("sync_poll_sign_in");
    await vi.advanceTimersByTimeAsync(1_000);

    // Assert
    expect(pollsBeforeNewInterval).toBe(1);
    expect(useAccount.getState().kind).toBe("github_session");
  });

  it("stops and reports when the sign-in fails", async () => {
    // Arrange
    polls = [new Error("denied")];

    // Act
    await useAccount.getState().startSignIn();
    await vi.advanceTimersByTimeAsync(5_000);

    // Assert
    expect(useAccount.getState().signIn).toBeNull();
    expect(useNotifications.getState().notifications).toHaveLength(1);
  });

  it("stops polling when the sign-in is cancelled", async () => {
    // Arrange
    await useAccount.getState().startSignIn();

    // Act
    useAccount.getState().cancelSignIn();
    await vi.advanceTimersByTimeAsync(30_000);

    // Assert
    expect(count("sync_poll_sign_in")).toBe(0);
  });

  it("forgets the credential when signing out", async () => {
    // Arrange
    useAccount.setState({ kind: "github_session" });

    // Act
    await useAccount.getState().signOut();

    // Assert
    expect(calls).toContain("sync_sign_out");
    expect(useAccount.getState().kind).toBe("none");
  });

  function count(command: string) {
    return calls.filter((called) => called === command).length;
  }
});
