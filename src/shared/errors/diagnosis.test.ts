import { mockIPC, clearMocks } from "@tauri-apps/api/mocks";
import { afterEach, describe, expect, it } from "vitest";
import { call } from "../gateway/call";
import { diagnose } from "./diagnosis";
import { issueUrl } from "./issue";

describe("diagnosis of errors", () => {
  afterEach(() => clearMocks());

  it("tells the command of the core that failed", async () => {
    // Arrange
    mockIPC(() => {
      throw { code: "io", params: {} };
    });
    const error = await call("notes_save_note").catch((e: unknown) => e);

    // Act
    const diagnosis = diagnose(error);

    // Assert
    expect(diagnosis).toEqual({
      code: "io",
      operation: "notes_save_note",
      clues: [],
    });
  });

  it("keeps only the harmless clues of a detail", () => {
    // Arrange
    const error = {
      code: "io",
      params: {
        path: "Diary/Secret.md",
        detail: "/Users/me/Diary/Secret.md: Permission denied (os error 13)",
      },
    };

    // Act
    const diagnosis = diagnose(error);

    // Assert
    expect(diagnosis.clues).toEqual(["os error 13"]);
  });

  it("reads where a failure of the interface happened in WebKit and Chromium", () => {
    // Arrange
    const error = new TypeError("Secret.md is not a function");
    error.stack = [
      "TypeError: Secret.md is not a function",
      "render@tauri://localhost/assets/index-abc.js:12:34",
      "    at save (http://tauri.localhost/assets/index-abc.js:56:78)",
      "    at http://tauri.localhost/assets/index-abc.js:9:1",
    ].join("\n");

    // Act
    const diagnosis = diagnose(error);

    // Assert
    expect(diagnosis).toEqual({
      code: "TypeError",
      operation: null,
      clues: [
        "render index-abc.js:12:34",
        "save index-abc.js:56:78",
        "anonymous index-abc.js:9:1",
      ],
    });
  });

  it("knows nothing about a value that is not an error", () => {
    // Arrange
    // Act
    const diagnosis = diagnose("Secret.md");

    // Assert
    expect(diagnosis).toEqual({
      code: "unexpected",
      operation: null,
      clues: [],
    });
  });
});

describe("issue of an error", () => {
  it("is filled in with the installation and the diagnosis", () => {
    // Arrange
    const diagnosis = {
      code: "io",
      operation: "notes_save_note",
      clues: ["os error 13"],
    };

    // Act
    const url = new URL(
      issueUrl(diagnosis, { version: "0.9.0", system: "macos aarch64" }),
    );

    // Assert
    expect(url.origin + url.pathname).toBe(
      "https://github.com/AstonRendar/arbolog/issues/new",
    );
    expect(url.searchParams.get("title")).toBe(
      "Error `io` in `notes_save_note`",
    );
    const body = url.searchParams.get("body") ?? "";
    expect(body).toContain("- Arbolog: 0.9.0\n- System: macos aarch64");
    expect(body).toContain("- `os error 13`");
  });

  it("admits what it does not know", () => {
    // Arrange
    const diagnosis = { code: "TypeError", operation: null, clues: [] };

    // Act
    const url = new URL(issueUrl(diagnosis, null));

    // Assert
    expect(url.searchParams.get("title")).toBe("Error `TypeError`");
    expect(url.searchParams.get("body")).toContain("- System: unknown");
  });
});
