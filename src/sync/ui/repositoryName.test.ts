import { describe, expect, it } from "vitest";
import { suggestedRepositoryName } from "./repositoryName";

describe("suggestedRepositoryName", () => {
  it.each([
    ["notes", "notes"],
    ["Mis notas de año", "Mis-notas-de-ano"],
    ["Work / 2026", "Work-2026"],
    ["site.git", "site"],
    ["笔记", "notes"],
    ["..", "notes"],
  ])("turns %s into %s", (vault, expected) => {
    // Arrange
    // Act
    const name = suggestedRepositoryName(vault);

    // Assert
    expect(name).toBe(expected);
  });
});
