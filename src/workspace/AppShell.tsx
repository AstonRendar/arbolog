import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { notesGateway } from "../notes/gateway/notesGateway";
import { reloadEditors, useEditor } from "../notes/store/editorStore";
import { useImages } from "../notes/store/imageStore";
import { useTreeReveal } from "../notes/store/treeRevealStore";
import { useVault } from "../notes/store/vaultStore";
import { NotePicker, QuickSwitcher } from "../notes/ui/QuickSwitcher";
import { useBookmarks } from "../notes/store/bookmarkStore";
import { usePinnedCommands } from "../notes/store/pinnedCommandStore";
import { useEditorSettings } from "../notes/store/editorSettingsStore";
import { usePropertiesDisplay } from "../notes/store/propertiesDisplayStore";
import { useSearch } from "../notes/store/searchStore";
import { openDailyNote } from "../notes/ui/datedNote";
import { SearchPanel } from "../notes/ui/SearchPanel";
import { TreeDialog, VaultTree } from "../notes/ui/VaultTree";
import {
  reportingErrors,
  useNotifications,
} from "../shared/ui/notificationStore";
import { syncGateway } from "../sync/gateway/syncGateway";
import { usePublication } from "../sync/store/publicationStore";
import { useSync } from "../sync/store/syncStore";
import { PublishDialog } from "../sync/ui/PublishDialog";
import { SyncStatus } from "../sync/ui/SyncStatus";
import { VersionDialog } from "../sync/ui/VersionDialog";
import { usePreferences } from "../preferences/store/preferencesStore";
import { flushEditors } from "../notes/store/editorStore";
import { rememberOperation } from "../shared/gateway/operations";
import { usePlatform } from "./platformStore";
import styles from "./AppShell.module.css";
import { BranchPicker } from "./BranchPicker";
import { MyVaultsDialog } from "./MyVaultsDialog";
import { CommandPalette } from "./CommandPalette";
import { shellCommands, type ShellActions } from "./commands";
import { useSlashCommands } from "../notes/store/slashCommandStore";
import { SettingsDialog } from "./SettingsDialog";
import { AppearanceDialog } from "./AppearanceDialog";
import { FilesAndLinksDialog } from "./FilesAndLinksDialog";
import { HotkeysDialog } from "./HotkeysDialog";
import { commandFor, hotkeyOf } from "./hotkeys";
import { useAppearance } from "../notes/store/appearanceStore";
import { useFilesAndLinks } from "../notes/store/filesAndLinksStore";
import { applyAppearance } from "../notes/ui/applyAppearance";
import { useHotkeys } from "../notes/store/hotkeyStore";
import { Panes } from "./Panes";
import { GraphDialog } from "../notes/graph/GraphDialog";
import { FileRecoveryDialog } from "../notes/recovery/FileRecoveryDialog";
import { SidePanel } from "./SidePanel";
import { hasSidePanel } from "./sidePanelStore";
import { Icon } from "../shared/ui/Icon";
import { WorkspacesDialog } from "./WorkspacesDialog";

type Overlay =
  | {
      kind:
        | "switcher"
        | "version"
        | "palette"
        | "settings"
        | "branches"
        | "merge"
        | "graph"
        | "hotkeys"
        | "filesAndLinks"
        | "appearance"
        | "recovery"
        | "workspaces"
        | "vaults";
    }
  | { kind: "newNote" | "newFolder" | "newBase" | "newCanvas"; folder: null };

export function AppShell() {
  const { t } = useTranslation();
  const vault = useVault((state) => state.vault);
  const selected = useVault((state) => state.selected);
  const selectedNote = hasSidePanel(selected) ? selected : null;
  const close = useVault((state) => state.close);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const searching = useSearch((state) => state.open);
  const publishing = usePublication((state) => state.open);
  const publishable = useSync(
    (state) => state.status !== null && state.status.remote === null,
  );

  useEffect(() => {
    void reportingErrors(() => useSync.getState().refresh());
    void reportingErrors(() => useBookmarks.getState().load());
    void reportingErrors(() => usePinnedCommands.getState().load());
    void reportingErrors(() => usePropertiesDisplay.getState().load());
    void reportingErrors(() => useEditorSettings.getState().load());
    void reportingErrors(() => useHotkeys.getState().load());
    void reportingErrors(() => useFilesAndLinks.getState().load());
    void reportingErrors(() => useAppearance.getState().load());
    const subscriptions = [
      notesGateway.onChanged((paths) => {
        void reportingErrors(() => useSync.getState().refresh());
        void reportingErrors(() => useImages.getState().refresh());
        void reportingErrors(async () => {
          await useVault.getState().refresh();
          await reloadEditors(paths);
        });
      }),
      notesGateway.onSynchronized((paths) => {
        void reportingErrors(() => reloadEditors(paths));
      }),
      notesGateway.onFlushRequested((id) => {
        void useEditor.getState().answerFlushRequest(id);
      }),
      syncGateway.onStarted(() => useSync.getState().started()),
      syncGateway.onFinished((report) => {
        void reportingErrors(() => useSync.getState().finished(report));
      }),
      syncGateway.onFailed((error) => {
        rememberOperation(error, "sync_synchronize");
        useNotifications.getState().report(error);
        void reportingErrors(() => useSync.getState().failed());
      }),
    ];
    return () => {
      for (const subscription of subscriptions) {
        void subscription.then((stop) => stop());
      }
    };
  }, []);

  useEffect(() => {
    let undo = applyAppearance(useAppearance.getState(), "");
    const stop = useAppearance.subscribe((state) => {
      undo();
      undo = applyAppearance(state, state.snippetCss);
    });
    return () => {
      stop();
      undo();
    };
  }, []);

  useEffect(
    () =>
      useVault.subscribe((state, previous) => {
        if (state.vault?.path !== previous.vault?.path) {
          useImages.getState().forget();
          useSync.setState({ status: null });
          void reportingErrors(() => useSync.getState().refresh());
          void reportingErrors(() => useBookmarks.getState().load());
          void reportingErrors(() => usePinnedCommands.getState().load());
          void reportingErrors(() => usePropertiesDisplay.getState().load());
          void reportingErrors(() => useEditorSettings.getState().load());
          void reportingErrors(() => useHotkeys.getState().load());
          void reportingErrors(() => useFilesAndLinks.getState().load());
          void reportingErrors(() => useAppearance.getState().load());
        }
        if (state.selected !== previous.selected) {
          setNavigationOpen(false);
        }
      }),
    [],
  );

  useEffect(() => {
    const unsubscribes = [
      useTreeReveal.subscribe(() => setNavigationOpen(true)),
      useSearch.subscribe((state, previous) => {
        if (state.open && (!previous.open || state.query !== previous.query)) {
          setNavigationOpen(true);
        }
      }),
    ];
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, []);

  const showSearch = () => {
    useSearch.getState().show();
    setNavigationOpen(true);
  };

  const closeOverlay = () => setOverlay(null);
  const canPrint = usePlatform(
    (state) => state.capabilities?.canPrint ?? false,
  );
  const manual = usePreferences(
    (state) => state.preferences?.syncMode === "manual",
  );
  const nameVersion = () => setOverlay({ kind: "version" });
  const sync = () =>
    void reportingErrors(async () => {
      if (manual) {
        await flushEditors();
        await useSync.getState().refresh();
        if ((useSync.getState().status?.pendingChanges ?? 0) > 0) {
          nameVersion();
          return;
        }
      }
      await useSync.getState().synchronize();
    });
  const actions: ShellActions = {
    sync,
    nameVersion,
    openSwitcher: () => setOverlay({ kind: "switcher" }),
    openPalette: () => setOverlay({ kind: "palette" }),
    openHotkeys: () => setOverlay({ kind: "hotkeys" }),
    openSearch: showSearch,
    openSettings: () => setOverlay({ kind: "settings" }),
    chooseBranch: () => setOverlay({ kind: "branches" }),
    mergeNote: () => setOverlay({ kind: "merge" }),
    openGraph: () => setOverlay({ kind: "graph" }),
    openFileRecovery: () => setOverlay({ kind: "recovery" }),
    openWorkspaces: () => setOverlay({ kind: "workspaces" }),
    switchVault: () => setOverlay({ kind: "vaults" }),
    create: (kind) => setOverlay({ kind, folder: null }),
  };
  const canOpenWindows = usePlatform(
    (state) => state.capabilities?.canOpenWindows ?? false,
  );
  const commands = shellCommands(
    actions,
    selectedNote !== null,
    canPrint,
    canOpenWindows,
    publishable,
  );
  const allCommands = shellCommands(
    actions,
    true,
    canPrint,
    canOpenWindows,
    true,
  );
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const hotkey = hotkeyOf(event);
      if (event.defaultPrevented || hotkey === null) {
        return;
      }
      const command = commandFor(
        hotkey,
        commands,
        useHotkeys.getState().custom,
      );
      if (command) {
        event.preventDefault();
        command.run();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [commands]);
  useEffect(() =>
    useSlashCommands
      .getState()
      .register(
        commands.map(({ id, label, run }) => ({ id, label: t(label), run })),
      ),
  );

  return (
    <div
      className={styles.shell}
      data-testid="app-shell"
      data-with-panel={selectedNote !== null}
      data-navigation={navigationOpen ? "open" : "closed"}
    >
      {navigationOpen && (
        <div
          className={styles.backdrop}
          data-testid="navigation-backdrop"
          onClick={() => setNavigationOpen(false)}
        />
      )}
      <aside className={styles.sidebar}>
        <header className={styles.header}>
          <button
            type="button"
            className={styles.vaultName}
            title={t("vaults.mine")}
            aria-label={`${t("vaults.mine")}: ${vault?.name ?? ""}`}
            onClick={() => setOverlay({ kind: "vaults" })}
          >
            <span>{vault?.name}</span>
            <Icon name="chevronDown" small />
          </button>
          <button
            type="button"
            title={t("commands.palette")}
            aria-label={t("commands.palette")}
            onClick={() => setOverlay({ kind: "palette" })}
          >
            <Icon name="command" />
          </button>
          <button
            type="button"
            title={t("search.title")}
            aria-label={t("search.title")}
            aria-pressed={searching}
            onClick={() =>
              searching
                ? useSearch.getState().close()
                : useSearch.getState().show()
            }
          >
            <Icon name="search" />
          </button>
          <button
            type="button"
            title={t("daily.open")}
            aria-label={t("daily.open")}
            onClick={() => void openDailyNote()}
          >
            <Icon name="calendar" />
          </button>
          <button
            type="button"
            title={t("tree.newNote")}
            aria-label={t("tree.newNote")}
            onClick={() => setOverlay({ kind: "newNote", folder: null })}
          >
            <Icon name="newNote" />
          </button>
          <button
            type="button"
            title={t("tree.newFolder")}
            aria-label={t("tree.newFolder")}
            onClick={() => setOverlay({ kind: "newFolder", folder: null })}
          >
            <Icon name="newFolder" />
          </button>
          <button
            type="button"
            title={t("settings.title")}
            aria-label={t("settings.title")}
            onClick={() => setOverlay({ kind: "settings" })}
          >
            <Icon name="settings" />
          </button>
          <button
            type="button"
            title={t("layout.closeVault")}
            aria-label={t("layout.closeVault")}
            onClick={close}
          >
            <Icon name="eject" />
          </button>
        </header>
        {searching ? <SearchPanel /> : <VaultTree />}
        <SyncStatus
          manual={manual}
          onChooseBranch={() => setOverlay({ kind: "branches" })}
          onSync={sync}
          onNameVersion={nameVersion}
        />
      </aside>
      <main className={styles.main}>
        <div className={styles.mobileBar}>
          <button
            type="button"
            aria-label={t("layout.showNotes")}
            onClick={() => setNavigationOpen(true)}
          >
            <Icon name="menu" />
          </button>
          <button
            type="button"
            className={styles.vaultName}
            title={t("vaults.mine")}
            aria-label={`${t("vaults.mine")}: ${vault?.name ?? ""}`}
            onClick={() => setOverlay({ kind: "vaults" })}
          >
            <span>{vault?.name}</span>
            <Icon name="chevronDown" small />
          </button>
        </div>
        <Panes />
      </main>
      {selectedNote && <SidePanel path={selectedNote} />}
      {overlay?.kind === "switcher" && <QuickSwitcher onClose={closeOverlay} />}
      {overlay?.kind === "palette" && (
        <CommandPalette commands={commands} onClose={closeOverlay} />
      )}
      {publishing && vault && (
        <PublishDialog
          vaultName={vault.name}
          onClose={() => usePublication.getState().hide()}
        />
      )}
      {overlay?.kind === "version" && <VersionDialog onClose={closeOverlay} />}
      {overlay?.kind === "branches" && <BranchPicker onClose={closeOverlay} />}
      {overlay?.kind === "vaults" && <MyVaultsDialog onClose={closeOverlay} />}
      {overlay?.kind === "merge" && selectedNote !== null && (
        <NotePicker
          label={t("composer.merge")}
          placeholder={t("composer.mergeInto")}
          exclude={selectedNote}
          onPick={(target) =>
            void reportingErrors(() =>
              useVault.getState().merge(selectedNote, target),
            )
          }
          onClose={closeOverlay}
        />
      )}
      {overlay?.kind === "graph" && <GraphDialog onClose={closeOverlay} />}
      {overlay?.kind === "hotkeys" && (
        <HotkeysDialog commands={allCommands} onClose={closeOverlay} />
      )}
      {overlay?.kind === "filesAndLinks" && (
        <FilesAndLinksDialog onClose={closeOverlay} />
      )}
      {overlay?.kind === "appearance" && (
        <AppearanceDialog onClose={closeOverlay} />
      )}
      {overlay?.kind === "workspaces" && (
        <WorkspacesDialog onClose={closeOverlay} />
      )}
      {overlay?.kind === "recovery" && (
        <FileRecoveryDialog onClose={closeOverlay} />
      )}
      {overlay?.kind === "settings" && (
        <SettingsDialog
          onClose={closeOverlay}
          onHotkeys={() => setOverlay({ kind: "hotkeys" })}
          onFilesAndLinks={() => setOverlay({ kind: "filesAndLinks" })}
          onAppearance={() => setOverlay({ kind: "appearance" })}
        />
      )}
      {(overlay?.kind === "newNote" ||
        overlay?.kind === "newFolder" ||
        overlay?.kind === "newBase" ||
        overlay?.kind === "newCanvas") && (
        <TreeDialog dialog={overlay} onClose={closeOverlay} />
      )}
    </div>
  );
}
