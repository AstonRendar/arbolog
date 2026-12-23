import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { i18n } from "i18next";
import { I18nextProvider } from "react-i18next";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createI18n } from "../shared/i18n";
import { resetStores } from "../shared/testing/resetStores";
import { Notifications } from "../shared/ui/Notifications";
import { useNotifications } from "../shared/ui/notificationStore";
import { CrashBoundary } from "./CrashBoundary";
import { errorHelp } from "./errorHelp";
import { usePlatform } from "./platformStore";
import { watchUncaughtErrors } from "./uncaughtErrors";

describe("reporting errors", () => {
  let texts: i18n;
  let opened: URL[];

  beforeAll(async () => {
    texts = await createI18n("en");
  });

  beforeEach(() => {
    resetStores();
    opened = [];
    mockIPC((command, args) => {
      if (command === "plugin:opener|open_url") {
        opened.push(new URL((args as { url: string }).url));
      }
      return null;
    });
    usePlatform.setState({
      capabilities: {
        canOpenFolders: true,
        canPrint: true,
        canOpenWindows: true,
        managedVaultsFolder: null,
        version: "0.9.0",
        system: "macos aarch64",
      },
    });
  });

  afterEach(() => {
    cleanup();
    clearMocks();
    vi.restoreAllMocks();
  });

  it("opens an issue without the name of the note", async () => {
    // Arrange
    showNotifications();
    useNotifications.getState().report({
      code: "io",
      params: { path: "Secret.md", detail: "Secret.md (os error 13)" },
    });

    // Act
    await userEvent.click(
      await screen.findByRole("button", { name: "Report the error" }),
    );

    // Assert
    await waitFor(() => expect(opened).toHaveLength(1));
    expect(opened[0]?.searchParams.get("body")).toContain("os error 13");
    expect(opened[0]?.href).not.toContain("Secret");
  });

  it("does not ask to report what the user can solve", async () => {
    // Arrange
    showNotifications();

    // Act
    useNotifications.getState().report({ code: "network", params: {} });

    // Assert
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Report the error" }),
    ).not.toBeInTheDocument();
  });

  it("shows a way out when the interface fails", async () => {
    // Arrange
    vi.spyOn(console, "error").mockImplementation(() => {});
    const Broken = () => {
      throw new TypeError("Secret.md");
    };

    // Act
    render(
      <I18nextProvider i18n={texts}>
        <CrashBoundary>
          <Broken />
        </CrashBoundary>
      </I18nextProvider>,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Report the error" }),
    );

    // Assert
    expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();
    await waitFor(() => expect(opened).toHaveLength(1));
    expect(opened[0]?.searchParams.get("title")).toBe("Error `TypeError`");
    expect(opened[0]?.searchParams.get("body")).not.toContain("Secret.md");
  });

  it("notices the errors nobody handled, but not the harmless ones", () => {
    // Arrange
    const ignore = () => {};
    window.addEventListener("error", ignore);
    const stop = watchUncaughtErrors();

    // Act
    window.dispatchEvent(
      new ErrorEvent("error", { message: "Boom", error: new Error("Boom") }),
    );
    window.dispatchEvent(
      new ErrorEvent("error", {
        message:
          "ResizeObserver loop completed with undelivered notifications.",
      }),
    );
    stop();
    window.dispatchEvent(
      new ErrorEvent("error", { message: "Late", error: new Error("Late") }),
    );
    window.removeEventListener("error", ignore);

    // Assert
    expect(useNotifications.getState().notifications).toMatchObject([
      { key: "errors.unexpected", diagnosis: { code: "Error" } },
    ]);
  });

  function showNotifications() {
    render(
      <I18nextProvider i18n={texts}>
        <Notifications actionFor={errorHelp} />
      </I18nextProvider>,
    );
  }
});
