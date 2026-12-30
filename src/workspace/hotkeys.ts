import type { HotkeyView } from "../shared/bindings/HotkeyView";
import type { Command } from "./commands";

export type CustomHotkeys = Record<string, HotkeyView[]>;

const ORDER = ["Mod", "Ctrl", "Meta", "Shift", "Alt"];
const MODIFIER_KEYS = new Set(["Shift", "Control", "Alt", "Meta", "OS"]);

export const IS_MAC = /Mac|iPhone|iPad/.test(navigator.userAgent);

export function parseHotkey(spec: string): HotkeyView {
  const parts = spec.split("+");
  const key = parts.pop() ?? "";
  return { modifiers: parts, key };
}

export function formatHotkey(hotkey: HotkeyView): string {
  return [...hotkey.modifiers, hotkey.key].join("+");
}

export function hotkeyOf(
  event: Pick<
    KeyboardEvent,
    "key" | "code" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey"
  > &
    Partial<Pick<KeyboardEvent, "getModifierState">>,
  mac = IS_MAC,
): HotkeyView | null {
  if (MODIFIER_KEYS.has(event.key) || writesWithAltGr(event, mac)) {
    return null;
  }
  const modifiers: string[] = [];
  if (mac ? event.metaKey : event.ctrlKey) {
    modifiers.push("Mod");
  }
  if (mac ? event.ctrlKey : event.metaKey) {
    modifiers.push(mac ? "Ctrl" : "Meta");
  }
  if (event.shiftKey) {
    modifiers.push("Shift");
  }
  if (event.altKey) {
    modifiers.push("Alt");
  }
  return { modifiers, key: keyName(event) };
}

/** Windows reports AltGr as Ctrl and Alt together, also when it writes characters such as `@`. */
function writesWithAltGr(
  event: Partial<Pick<KeyboardEvent, "getModifierState">>,
  mac: boolean,
): boolean {
  return !mac && event.getModifierState?.("AltGraph") === true;
}

/** Whether a hotkey can run a command: a key with nothing else, or with Shift, is text. */
export function runsCommands({ modifiers, key }: HotkeyView): boolean {
  return (
    /^F\d+$/.test(key) || modifiers.some((modifier) => modifier !== "Shift")
  );
}

function keyName(event: Pick<KeyboardEvent, "key" | "code">): string {
  const letterOrDigit = /^(?:Key|Digit)(.)$/.exec(event.code);
  if (letterOrDigit?.[1]) {
    return letterOrDigit[1];
  }
  return event.key.length === 1 ? event.key.toUpperCase() : event.key;
}

export function sameHotkey(
  a: HotkeyView,
  b: HotkeyView,
  mac = IS_MAC,
): boolean {
  return (
    a.key.toLowerCase() === b.key.toLowerCase() &&
    canonical(a, mac) === canonical(b, mac)
  );
}

function canonical(hotkey: HotkeyView, mac: boolean): string {
  const modifiers = hotkey.modifiers.map((modifier) =>
    !mac && modifier === "Ctrl" ? "Mod" : modifier,
  );
  return ORDER.filter((modifier) => modifiers.includes(modifier)).join("+");
}

export function hotkeysOf(
  command: Command,
  custom: CustomHotkeys,
): HotkeyView[] {
  return (
    custom[command.id] ?? (command.hotkey ? [parseHotkey(command.hotkey)] : [])
  );
}

export function commandFor(
  hotkey: HotkeyView,
  commands: Command[],
  custom: CustomHotkeys,
  mac = IS_MAC,
): Command | undefined {
  if (!runsCommands(hotkey)) {
    return undefined;
  }
  const bound = commands.filter((command) =>
    hotkeysOf(command, custom).some((option) =>
      sameHotkey(option, hotkey, mac),
    ),
  );
  return bound.find(({ id }) => id in custom) ?? bound[0];
}
