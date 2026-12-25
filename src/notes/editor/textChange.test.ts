import { describe, expect, it } from "vitest";
import { changeBetween } from "./textChange";

describe("change between two texts", () => {
  it.each([
    ["a line added at the beginning", "one\ntwo", "zero\none\ntwo"],
    ["a line removed at the end", "one\ntwo\nthree", "one\ntwo"],
    ["a word replaced in the middle", "one two three", "one 2 three"],
    ["repeated text", "aaaa", "aa"],
    ["two edits apart", "one two three four", "1 two three 4"],
    ["everything", "one", "two"],
  ])("turns one into the other: %s", (_, before, after) => {
    // Arrange

    // Act
    const change = changeBetween(before, after);

    // Assert
    expect(
      before.slice(0, change.from) + change.insert + before.slice(change.to),
    ).toBe(after);
  });

  it("covers only the part that differs", () => {
    // Arrange
    const before = "# One\nfirst\n# Two\nsecond";
    const after = "# One\nfirst\nadded\n# Two\nsecond";

    // Act
    const change = changeBetween(before, after);

    // Assert
    expect(change).toEqual({ from: 12, to: 12, insert: "added\n" });
  });
});
