import { useEffect } from "react";
import { useHotkeys } from "../notes/store/hotkeyStore";
import type { Command } from "./commands";
import { commandFor, hotkeyOf } from "./hotkeys";

/** Runs the commands of a window with their hotkeys, also from its editors. */
export function useCommandHotkeys(commands: Command[]) {
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const hotkey = hotkeyOf(event);
      const command =
        hotkey && commandFor(hotkey, commands, useHotkeys.getState().custom);
      command?.run();
      return Boolean(command);
    };
    const pressOutsideEditors = (event: KeyboardEvent) => {
      if (!event.defaultPrevented && press(event)) {
        event.preventDefault();
      }
    };
    useHotkeys.setState({ press });
    window.addEventListener("keydown", pressOutsideEditors);
    return () => window.removeEventListener("keydown", pressOutsideEditors);
  }, [commands]);
}
