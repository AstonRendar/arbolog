import type { IconName } from "../../shared/ui/icons";
import type { FormatCommand } from "../store/editorCommandStore";

/** What gives format to a note, for the toolbar, the context menu and the command palette. */
export type FormatAction = {
  id: string;
  command: FormatCommand;
  label: string;
  icon: IconName;
  hotkey?: string;
};

export const INLINE_FORMATS: FormatAction[] = [
  {
    id: "editor:toggle-bold",
    command: "bold",
    label: "editor.format.bold",
    icon: "bold",
    hotkey: "Mod+B",
  },
  {
    id: "editor:toggle-italics",
    command: "italic",
    label: "editor.format.italic",
    icon: "italic",
    hotkey: "Mod+I",
  },
  {
    id: "editor:toggle-strikethrough",
    command: "strikethrough",
    label: "editor.format.strikethrough",
    icon: "strikethrough",
    hotkey: "Mod+Shift+X",
  },
  {
    id: "editor:toggle-highlight",
    command: "highlight",
    label: "editor.format.highlight",
    icon: "highlight",
    hotkey: "Mod+Shift+H",
  },
  {
    id: "editor:toggle-code",
    command: "code",
    label: "editor.format.code",
    icon: "code",
    hotkey: "Mod+Shift+C",
  },
  {
    id: "editor:insert-link",
    command: "link",
    label: "editor.format.link",
    icon: "link",
    hotkey: "Mod+K",
  },
];

export const LIST_FORMATS: FormatAction[] = [
  {
    id: "editor:toggle-bullet-list",
    command: "bulletList",
    label: "editor.format.bulletList",
    icon: "list",
    hotkey: "Mod+Shift+8",
  },
  {
    id: "editor:toggle-numbered-list",
    command: "numberedList",
    label: "editor.format.numberedList",
    icon: "numberedList",
    hotkey: "Mod+Shift+7",
  },
];

export const QUOTE_FORMAT: FormatAction = {
  id: "editor:toggle-blockquote",
  command: "quote",
  label: "editor.format.quote",
  icon: "quote",
  hotkey: "Mod+Shift+9",
};

export const HEADING_FORMATS: FormatAction[] = (
  [
    "heading1",
    "heading2",
    "heading3",
    "heading4",
    "heading5",
    "heading6",
    "heading0",
  ] as const
).map((command) => {
  const level = command.slice(-1);
  return {
    id: `editor:set-heading-${level}`,
    command,
    label: `editor.format.${command}`,
    icon: level === "0" ? "text" : "heading",
    hotkey: `Mod+Alt+${level}`,
  };
});

export const FORMAT_ACTIONS: FormatAction[] = [
  ...INLINE_FORMATS,
  ...LIST_FORMATS,
  QUOTE_FORMAT,
  ...HEADING_FORMATS,
];

export function isFormat(command: string): command is FormatCommand {
  return FORMAT_ACTIONS.some((action) => action.command === command);
}
