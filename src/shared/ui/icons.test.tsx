import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GitHubMark } from "../../sync/ui/GitHubMark";
import { Icon } from "./Icon";
import { ICON_PATHS, iconMarkup, type IconName } from "./icons";

const SOURCES = import.meta.glob<string>(
  ["../../**/*.{ts,tsx}", "!../../**/*.test.{ts,tsx}"],
  { query: "?raw", import: "default", eager: true },
);
const SYMBOLS =
  /[\p{Extended_Pictographic}\u00B9\u00D7\u2039\u2190-\u21FF\u2212\u22EE-\u22F1\u2300-\u23FF\u2500-\u27BF\u2B00-\u2BFF\uFF0B]/gu;
const KEY_NAMES = "./hotkeyLabel.ts";

describe("icons", () => {
  it("are never emoji nor other characters", () => {
    // Act
    const found = Object.entries(SOURCES)
      .filter(([file]) => file !== KEY_NAMES)
      .flatMap(([file, source]) =>
        [...source.matchAll(SYMBOLS)].map(([symbol]) => `${file}: ${symbol}`),
      );

    // Assert
    expect(Object.keys(SOURCES).length).toBeGreaterThan(100);
    expect(found).toEqual([]);
  });

  it("take their size and line from one place", () => {
    // Arrange
    const names = Object.keys(ICON_PATHS) as IconName[];

    // Act
    const { container } = render(
      <>
        {names.map((name) => (
          <Icon key={name} name={name} />
        ))}
        <GitHubMark />
      </>,
    );
    const icons = [...container.querySelectorAll("svg")];

    // Assert
    expect(icons).toHaveLength(names.length + 1);
    for (const icon of icons) {
      expect(icon).toHaveClass("icon");
      expect(icon).toHaveAttribute("aria-hidden", "true");
      expect(icon).not.toHaveAttribute("width");
      expect(icon).not.toHaveAttribute("stroke-width");
    }
  });

  it("look the same outside React", () => {
    // Arrange
    const { container } = render(<Icon name="close" small />);

    // Act
    const host = document.createElement("div");
    host.innerHTML = iconMarkup("close");

    // Assert
    expect(host.firstElementChild).toEqual(container.firstElementChild);
  });
});
