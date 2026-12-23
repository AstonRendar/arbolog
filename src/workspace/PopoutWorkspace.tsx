import type { i18n } from "i18next";
import { useEffect } from "react";
import { I18nextProvider } from "react-i18next";
import { notesGateway } from "../notes/gateway/notesGateway";
import { useBookmarks } from "../notes/store/bookmarkStore";
import { reloadEditors, useEditor } from "../notes/store/editorStore";
import { stopRememberingLayout } from "../notes/store/tabMemory";
import { useVault } from "../notes/store/vaultStore";
import { usePreferences } from "../preferences/store/preferencesStore";
import { applyTheme } from "../preferences/ui/applyTheme";
import { resolveLocale } from "../shared/i18n";
import { CrashBoundary } from "./CrashBoundary";
import { errorHelp } from "./errorHelp";
import { Notifications } from "../shared/ui/Notifications";
import { reportingErrors } from "../shared/ui/notificationStore";
import { Panes } from "./Panes";
import { SidePanel } from "./SidePanel";
import { hasSidePanel } from "./sidePanelStore";
import { titleOf, type Popout } from "./popout";
import styles from "./PopoutWorkspace.module.css";
import { watchUncaughtErrors } from "./uncaughtErrors";

/** A desktop window with one file of the vault the main window has open. */
export function PopoutWorkspace({
  i18n,
  popout,
}: {
  i18n: i18n;
  popout: Popout;
}) {
  const vault = useVault((state) => state.vault);
  const selected = useVault((state) => state.selected);
  const locale = usePreferences((state) => state.preferences?.locale);
  const theme = usePreferences((state) => state.preferences?.theme);

  useEffect(() => {
    stopRememberingLayout();
    document.title = titleOf(popout.file);
    void reportingErrors(() => usePreferences.getState().load());
    void reportingErrors(async () => {
      await useVault.getState().open(popout.vault);
      useVault.getState().select(popout.file);
      await useBookmarks.getState().load();
    });
    const subscriptions = [
      notesGateway.onChanged((paths) => {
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
    ];
    return () => {
      for (const subscription of subscriptions) {
        void subscription.then((stop) => stop());
      }
    };
  }, [popout]);

  useEffect(() => {
    void i18n.changeLanguage(locale ?? resolveLocale(navigator.languages));
  }, [i18n, locale]);

  useEffect(() => applyTheme(theme), [theme]);

  useEffect(() => watchUncaughtErrors(), []);

  return (
    <I18nextProvider i18n={i18n}>
      <CrashBoundary>
        <div className={styles.popout} data-with-panel={hasSidePanel(selected)}>
          <main className={styles.main}>{vault && <Panes />}</main>
          {hasSidePanel(selected) && <SidePanel path={selected} />}
        </div>
      </CrashBoundary>
      <Notifications actionFor={errorHelp} />
    </I18nextProvider>
  );
}
