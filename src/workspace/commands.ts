import { FORMAT_ACTIONS } from "../notes/editor/formatActions";
import {
  useEditorCommands,
  type EditorCommand,
} from "../notes/store/editorCommandStore";
import { useEditorSettings } from "../notes/store/editorSettingsStore";
import { useEditor } from "../notes/store/editorStore";
import { useVault } from "../notes/store/vaultStore";
import { createUniqueNote, openDailyNote } from "../notes/ui/datedNote";
import { openRandomNote } from "../notes/ui/randomNote";
import { reportingErrors } from "../shared/ui/notificationStore";
import { usePublication } from "../sync/store/publicationStore";
import { moveToNewWindow } from "./popout";

/** The headings of the hotkeys list, in their order. */
export const COMMAND_GROUPS = [
  "general",
  "notes",
  "tabs",
  "editor",
  "format",
  "tables",
] as const;

export type CommandGroup = (typeof COMMAND_GROUPS)[number];

export type Command = {
  id: string;
  label: string;
  group: CommandGroup;
  hotkey?: string;
  run: () => void;
};

export type ShellActions = {
  openSwitcher: () => void;
  openPalette: () => void;
  openHotkeys: () => void;
  openSearch: () => void;
  openSettings: () => void;
  chooseBranch: () => void;
  sync: () => void;
  nameVersion: () => void;
  mergeNote: () => void;
  openGraph: () => void;
  openFileRecovery: () => void;
  openWorkspaces: () => void;
  switchVault: () => void;
  create: (kind: "newNote" | "newFolder" | "newBase" | "newCanvas") => void;
};

const TABLE_COMMANDS: [string, string, EditorCommand][] = [
  ["editor:insert-table", "editor.table.insert", "insertTable"],
  ["editor:table-row-after", "editor.table.addRow", "tableAddRow"],
  ["editor:table-col-after", "editor.table.addColumn", "tableAddColumn"],
  ["editor:table-row-delete", "editor.table.deleteRow", "tableDeleteRow"],
  ["editor:table-col-delete", "editor.table.deleteColumn", "tableDeleteColumn"],
  ["editor:table-col-align-left", "editor.table.alignLeft", "tableAlignLeft"],
  [
    "editor:table-col-align-center",
    "editor.table.alignCenter",
    "tableAlignCenter",
  ],
  [
    "editor:table-col-align-right",
    "editor.table.alignRight",
    "tableAlignRight",
  ],
];

export function shellCommands(
  actions: ShellActions,
  noteOpen: boolean,
  canPrint = false,
  canOpenWindows = false,
  publishable = false,
): Command[] {
  const commands: Command[] = [
    {
      id: "switcher:open",
      label: "commands.openSwitcher",
      group: "notes",
      hotkey: "Mod+O",
      run: actions.openSwitcher,
    },
    {
      id: "command-palette:open",
      label: "commands.openPalette",
      group: "general",
      hotkey: "Mod+P",
      run: actions.openPalette,
    },
    {
      id: "global-search:open",
      label: "commands.search",
      group: "notes",
      hotkey: "Mod+Shift+F",
      run: actions.openSearch,
    },
    {
      id: "file-explorer:new-file",
      label: "tree.newNote",
      group: "notes",
      hotkey: "Mod+N",
      run: () => actions.create("newNote"),
    },
    {
      id: "file-explorer:new-folder",
      label: "tree.newFolder",
      group: "notes",
      hotkey: "Mod+Shift+N",
      run: () => actions.create("newFolder"),
    },
    {
      id: "bases:new-file",
      label: "tree.newBase",
      group: "notes",
      run: () => actions.create("newBase"),
    },
    {
      id: "canvas:new-file",
      label: "tree.newCanvas",
      group: "notes",
      run: () => actions.create("newCanvas"),
    },
    {
      id: "daily-notes",
      label: "daily.open",
      group: "notes",
      hotkey: "Mod+Shift+D",
      run: () => void openDailyNote(),
    },
    {
      id: "zk-prefixer",
      label: "commands.uniqueNote",
      group: "notes",
      run: () => void createUniqueNote(),
    },
    {
      id: "random-note",
      label: "commands.randomNote",
      group: "notes",
      run: () => openRandomNote(),
    },
    {
      id: "workspace:close",
      label: "commands.closeTab",
      group: "tabs",
      hotkey: "Mod+W",
      run: () => {
        const active = useVault.getState().selected;
        if (active !== null) {
          useVault.getState().closeTab(active);
        }
      },
    },
    {
      id: "workspace:split-vertical",
      label: "commands.splitRight",
      group: "tabs",
      run: () => useVault.getState().split("row"),
    },
    {
      id: "workspace:split-horizontal",
      label: "commands.splitDown",
      group: "tabs",
      run: () => useVault.getState().split("column"),
    },
    {
      id: "workspace:next-tab",
      label: "commands.nextTab",
      group: "tabs",
      hotkey: "Ctrl+Tab",
      run: () => useVault.getState().cycleTab(1),
    },
    {
      id: "workspace:previous-tab",
      label: "commands.previousTab",
      group: "tabs",
      hotkey: "Ctrl+Shift+Tab",
      run: () => useVault.getState().cycleTab(-1),
    },
    {
      id: "arbolog:sync",
      label: "commands.sync",
      group: "general",
      hotkey: "Mod+S",
      run: actions.sync,
    },
    {
      id: "arbolog:name-version",
      label: "sync.version.name",
      group: "general",
      hotkey: "Mod+Shift+S",
      run: actions.nameVersion,
    },
    {
      id: "arbolog:choose-branch",
      label: "commands.chooseBranch",
      group: "general",
      hotkey: "Mod+Shift+B",
      run: actions.chooseBranch,
    },
    {
      id: "graph:open",
      label: "graph.open",
      group: "notes",
      hotkey: "Mod+G",
      run: actions.openGraph,
    },
    {
      id: "workspaces:save-and-load",
      label: "commands.manageWorkspaces",
      group: "general",
      run: actions.openWorkspaces,
    },
    {
      id: "file-recovery:open",
      label: "recovery.open",
      group: "notes",
      run: actions.openFileRecovery,
    },
    {
      id: "app:open-settings",
      label: "settings.title",
      group: "general",
      hotkey: "Mod+,",
      run: actions.openSettings,
    },
    {
      id: "arbolog:open-hotkeys",
      label: "hotkeys.title",
      group: "general",
      run: actions.openHotkeys,
    },
    {
      id: "app:open-vault",
      label: "vaults.mine",
      group: "general",
      hotkey: "Mod+Shift+O",
      run: actions.switchVault,
    },
  ];
  if (publishable) {
    commands.push({
      id: "arbolog:save-to-github",
      label: "publish.title",
      group: "general",
      run: () => usePublication.getState().show(),
    });
  }
  if (noteOpen) {
    commands.push(...editorCommands(canPrint), {
      id: "note-composer:merge-file",
      label: "composer.merge",
      group: "notes",
      run: actions.mergeNote,
    });
    if (canOpenWindows) {
      commands.push({
        id: "workspace:move-to-new-window",
        label: "tabs.moveToNewWindow",
        group: "tabs",
        run: () => {
          const selected = useVault.getState().selected;
          if (selected !== null) {
            void reportingErrors(() => moveToNewWindow(selected));
          }
        },
      });
    }
  }
  return commands;
}

/** The commands the open note runs without anything else of the window. */
export function editorCommands(canPrint: boolean): Command[] {
  const commands: Command[] = [
    {
      id: "editor:open-search",
      label: "editor.search.findInNote",
      group: "editor",
      hotkey: "Mod+F",
      run: () => useEditorCommands.getState().request("search"),
    },
    {
      id: "editor:open-search-replace",
      label: "editor.search.findAndReplace",
      group: "editor",
      hotkey: "Mod+Alt+F",
      run: () => useEditorCommands.getState().request("replace"),
    },
    {
      id: "editor:toggle-checklist-status",
      label: "editor.toggleTask",
      group: "editor",
      hotkey: "Mod+L",
      run: () => useEditorCommands.getState().request("task"),
    },
    ...FORMAT_ACTIONS.map(({ id, label, hotkey, command }) => ({
      id,
      label,
      group: "format" as const,
      hotkey,
      run: () => useEditorCommands.getState().request(command),
    })),
    ...TABLE_COMMANDS.map(([id, label, command]) => ({
      id,
      label,
      group: "tables" as const,
      run: () => useEditorCommands.getState().request(command),
    })),
    {
      id: "markdown:toggle-preview",
      label: "commands.togglePreview",
      group: "editor",
      hotkey: "Mod+E",
      run: () => {
        const { mode, show } = useEditor.getState();
        show(mode === "edit" ? "preview" : "edit");
      },
    },
    {
      id: "editor:toggle-source",
      label: "commands.toggleSource",
      group: "editor",
      hotkey: "Mod+Shift+E",
      run: () => {
        const { livePreview, change } = useEditorSettings.getState();
        void reportingErrors(() => change("livePreview", !livePreview));
      },
    },
    {
      id: "editor:toggle-fold",
      label: "editor.folding.toggle",
      group: "editor",
      run: () => useEditorCommands.getState().request("toggleFold"),
    },
    {
      id: "editor:fold-all",
      label: "editor.folding.foldAll",
      group: "editor",
      run: () => useEditorCommands.getState().request("foldAll"),
    },
    {
      id: "editor:unfold-all",
      label: "editor.folding.unfoldAll",
      group: "editor",
      run: () => useEditorCommands.getState().request("unfoldAll"),
    },
    {
      id: "note-composer:split-file",
      label: "composer.extract",
      group: "notes",
      run: () => useEditorCommands.getState().request("extract"),
    },
    {
      id: "templates:insert-template",
      label: "templates.insert",
      group: "notes",
      hotkey: "Mod+Alt+T",
      run: () => useEditorCommands.getState().request("template"),
    },
    {
      id: "editor:attach-file",
      label: "images.attach",
      group: "notes",
      hotkey: "Mod+Alt+I",
      run: () => useEditorCommands.getState().request("attachment"),
    },
    {
      id: "slides:start",
      label: "slides.start",
      group: "notes",
      run: () => useEditorCommands.getState().request("slides"),
    },
    {
      id: "audio-recorder:start",
      label: "recorder.toggle",
      group: "notes",
      hotkey: "Mod+Shift+R",
      run: () => useEditorCommands.getState().request("record"),
    },
  ];
  if (canPrint) {
    commands.push({
      id: "workspace:export-pdf",
      label: "exportPdf.command",
      group: "notes",
      hotkey: "Mod+Shift+P",
      run: () => useEditorCommands.getState().request("exportPdf"),
    });
  }
  return commands;
}
