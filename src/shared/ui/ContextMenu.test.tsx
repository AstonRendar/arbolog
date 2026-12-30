import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ContextMenu } from "./ContextMenu";

describe("ContextMenu", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("opens a submenu and closes everything when one of its items runs", async () => {
    // Arrange
    const bold = vi.fn();
    const onClose = vi.fn();
    render(
      <ContextMenu
        x={10}
        y={10}
        onClose={onClose}
        items={[
          { label: "Paste", action: vi.fn() },
          "separator",
          { label: "Format", items: [{ label: "Bold", action: bold }] },
        ]}
      />,
    );
    const closed = screen.queryByRole("menuitem", { name: "Bold" });

    // Act
    await userEvent.click(screen.getByRole("menuitem", { name: "Format" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Bold" }));

    // Assert
    expect(closed).not.toBeInTheDocument();
    expect(screen.getByRole("separator")).toBeInTheDocument();
    expect(bold).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("shows only the submenu under the pointer", async () => {
    // Arrange
    render(
      <ContextMenu
        x={10}
        y={10}
        onClose={vi.fn()}
        items={[
          { label: "Format", items: [{ label: "Bold", action: vi.fn() }] },
          { label: "Insert", items: [{ label: "Table", action: vi.fn() }] },
        ]}
      />,
    );

    // Act
    await userEvent.hover(screen.getByRole("menuitem", { name: "Format" }));
    const first = screen.queryByRole("menuitem", { name: "Bold" });
    await userEvent.hover(screen.getByRole("menuitem", { name: "Insert" }));

    // Assert
    expect(first).toBeInstanceOf(HTMLElement);
    expect(first).not.toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Table" })).toBeInTheDocument();
  });

  it("stays inside the window near its edges", () => {
    // Arrange
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(window.innerWidth - 20, window.innerHeight - 50, 200, 300),
    );

    // Act
    render(
      <ContextMenu
        x={window.innerWidth - 20}
        y={window.innerHeight - 50}
        onClose={vi.fn()}
        items={[{ label: "Paste", action: vi.fn() }]}
      />,
    );

    // Assert
    expect(screen.getByRole("menu").style.translate).toBe("-188px -258px");
  });

  it("stays inside the window when it is placed again", () => {
    // Arrange
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        const moved = Number.parseFloat(
          this.style.translate.split(" ")[1] ?? "",
        );
        return new DOMRect(0, window.innerHeight - 50 + (moved || 0), 200, 300);
      },
    );

    // Act
    render(
      <StrictMode>
        <ContextMenu
          x={0}
          y={window.innerHeight - 50}
          onClose={vi.fn()}
          items={[{ label: "Paste", action: vi.fn() }]}
        />
      </StrictMode>,
    );

    // Assert
    expect(screen.getByRole("menu").style.translate).toContain("-258px");
  });

  it("stays inside the window when a keyboard makes it shorter", () => {
    // Arrange
    const height = window.innerHeight;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, height - 400, 200, 300),
    );
    render(
      <ContextMenu
        x={0}
        y={height - 400}
        onClose={vi.fn()}
        items={[{ label: "Paste", action: vi.fn() }]}
      />,
    );
    const placed = screen.getByRole("menu").style.translate;

    // Act
    vi.stubGlobal("innerHeight", height - 250);
    fireEvent(window, new Event("resize"));

    // Assert
    expect(placed).toContain("0px");
    expect(screen.getByRole("menu").style.translate).toContain("-158px");
  });
});
