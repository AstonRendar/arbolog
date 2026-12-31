const MAC = /Mac|iPhone|iPad/.test(navigator.userAgent);

const MAC_KEYS: Record<string, string> = {
  Mod: "⌘",
  Shift: "⇧",
  Ctrl: "⌃",
  Alt: "⌥",
};
const OTHER_KEYS: Record<string, string> = { Mod: "Ctrl" };

/** The keys that make a hotkey of a letter, as each system names them. */
export const COMMAND_MODIFIERS = (
  MAC ? ["Mod", "Ctrl", "Alt"] : ["Mod", "Alt"]
).map(hotkeyLabel);

export function hotkeyLabel(hotkey: string): string {
  return hotkey
    .split("+")
    .map((key) => (MAC ? (MAC_KEYS[key] ?? key) : (OTHER_KEYS[key] ?? key)))
    .join(MAC ? "" : "+");
}
