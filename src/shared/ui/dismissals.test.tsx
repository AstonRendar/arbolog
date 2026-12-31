import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDismissals, useDismissible } from "./dismissals";

describe("dismissals", () => {
  afterEach(cleanup);

  it("closes only what was opened last", async () => {
    // Arrange
    const closeWindow = vi.fn();
    const closeMenu = vi.fn();
    render(<Dismissible onDismiss={closeWindow} />);
    render(<Dismissible onDismiss={closeMenu} />);

    // Act
    await userEvent.keyboard("{Escape}");

    // Assert
    expect(closeMenu).toHaveBeenCalledOnce();
    expect(closeWindow).not.toHaveBeenCalled();
  });

  it("goes on with what was open before", async () => {
    // Arrange
    const closeWindow = vi.fn();
    render(<Dismissible onDismiss={closeWindow} />);
    const menu = render(<Dismissible onDismiss={() => menu.unmount()} />);

    // Act
    await userEvent.keyboard("{Escape}");
    const callsWithTheMenu = closeWindow.mock.calls.length;
    await userEvent.keyboard("{Escape}");

    // Assert
    expect(callsWithTheMenu).toBe(0);
    expect(closeWindow).toHaveBeenCalledOnce();
  });

  it("closes without a key too, as the back button does", () => {
    // Arrange
    const close = vi.fn();
    render(<Dismissible onDismiss={close} />);

    // Act
    useDismissals.getState().dismissLast();

    // Assert
    expect(close).toHaveBeenCalledOnce();
  });

  it("skips what is not open", async () => {
    // Arrange
    const close = vi.fn();
    const { rerender } = render(<Dismissible onDismiss={close} />);
    rerender(<Dismissible onDismiss={close} open={false} />);

    // Act
    await userEvent.keyboard("{Escape}");

    // Assert
    expect(close).not.toHaveBeenCalled();
    expect(useDismissals.getState().open).toEqual([]);
  });

  it("keeps its place when what closes it changes", async () => {
    // Arrange
    const before = vi.fn();
    const after = vi.fn();
    const closeMenu = vi.fn();
    const { rerender } = render(<Dismissible onDismiss={before} />);
    const menu = render(<Dismissible onDismiss={closeMenu} />);

    // Act
    rerender(<Dismissible onDismiss={after} />);
    await userEvent.keyboard("{Escape}");
    menu.unmount();
    await userEvent.keyboard("{Escape}");

    // Assert
    expect(closeMenu).toHaveBeenCalledOnce();
    expect(before).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledOnce();
  });

  it("leaves alone the Escape a field or the editor already used", async () => {
    // Arrange
    const close = vi.fn();
    render(
      <>
        <Dismissible onDismiss={close} />
        <input autoFocus onKeyDown={(event) => event.preventDefault()} />
      </>,
    );

    // Act
    await userEvent.keyboard("{Escape}");

    // Assert
    expect(close).not.toHaveBeenCalled();
  });
});

function Dismissible({
  onDismiss,
  open,
}: {
  onDismiss: () => void;
  open?: boolean;
}) {
  useDismissible(onDismiss, open);
  return null;
}
