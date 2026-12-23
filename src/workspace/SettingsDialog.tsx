import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useEditorSettings } from "../notes/store/editorSettingsStore";
import {
  usePropertiesDisplay,
  type PropertiesDisplay,
} from "../notes/store/propertiesDisplayStore";
import { useVault } from "../notes/store/vaultStore";
import { usePreferences } from "../preferences/store/preferencesStore";
import dialogStyles from "../shared/ui/Dialog.module.css";
import { reportingErrors } from "../shared/ui/notificationStore";
import { syncGateway } from "../sync/gateway/syncGateway";
import { useAccount } from "../sync/store/accountStore";
import { useSync } from "../sync/store/syncStore";
import { GitHubAccount } from "../sync/ui/GitHubAccount";
import { usePlatform } from "./platformStore";
import styles from "./SettingsDialog.module.css";

const LANGUAGES = [
  ["en", "English"],
  ["es", "Español"],
  ["zh-CN", "简体中文"],
  ["ca", "Català"],
] as const;

export function SettingsDialog({
  onClose,
  onHotkeys,
  onFilesAndLinks,
  onAppearance,
}: {
  onClose: () => void;
  onHotkeys?: () => void;
  onFilesAndLinks?: () => void;
  onAppearance?: () => void;
}) {
  const { t } = useTranslation();
  const preferences = usePreferences((state) => state.preferences);
  const vaultOpen = useVault((state) => state.vault !== null);
  const status = useSync((state) => state.status);
  const version = usePlatform((state) => state.capabilities?.version);
  const [locale, setLocale] = useState(preferences?.locale ?? "");
  const [theme, setTheme] = useState(preferences?.theme ?? "system");
  const [minutes, setMinutes] = useState(
    String(preferences?.autoSyncMinutes ?? 5),
  );
  const [syncMode, setSyncMode] = useState(
    preferences?.syncMode ?? "automatic",
  );
  const [token, setToken] = useState("");
  const hasToken = useAccount((state) => state.kind === "personal_token");
  const [remote, setRemote] = useState(status?.remote ?? "");
  const savedDisplay = usePropertiesDisplay((state) => state.display);
  const [display, setDisplay] = useState(savedDisplay);
  const savedSpellcheck = useEditorSettings((state) => state.spellcheck);
  const savedVimMode = useEditorSettings((state) => state.vimMode);
  const savedLivePreview = useEditorSettings((state) => state.livePreview);
  const [spellcheck, setSpellcheck] = useState(savedSpellcheck);
  const [vimMode, setVimMode] = useState(savedVimMode);
  const [livePreview, setLivePreview] = useState(savedLivePreview);

  const save = (event: FormEvent) => {
    event.preventDefault();
    onClose();
    void reportingErrors(async () => {
      await usePreferences.getState().update({
        locale: locale === "" ? null : locale,
        theme,
        autoSyncMinutes: Number(minutes),
        syncMode,
      });
      if (vaultOpen && display !== savedDisplay) {
        await usePropertiesDisplay.getState().change(display);
      }
      if (vaultOpen && spellcheck !== savedSpellcheck) {
        await useEditorSettings.getState().change("spellcheck", spellcheck);
      }
      if (vaultOpen && vimMode !== savedVimMode) {
        await useEditorSettings.getState().change("vimMode", vimMode);
      }
      if (vaultOpen && livePreview !== savedLivePreview) {
        await useEditorSettings.getState().change("livePreview", livePreview);
      }
      if (token.trim() !== "") {
        await syncGateway.storeAccessToken(token.trim());
        await useAccount.getState().load();
      }
      const trimmedRemote = remote.trim();
      if (
        status?.isRepository &&
        trimmedRemote !== "" &&
        trimmedRemote !== status.remote
      ) {
        await syncGateway.connectRemote(trimmedRemote);
      }
      if (vaultOpen) {
        await useSync.getState().refresh();
      }
    });
  };

  const versionFolder = () =>
    reportingErrors(async () => {
      await syncGateway.initRepository();
      await useSync.getState().refresh();
    });

  const removeToken = () =>
    reportingErrors(() => useAccount.getState().signOut());

  return (
    <div className={dialogStyles.backdrop} onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label={t("settings.title")}
        className={`${dialogStyles.dialog} ${styles.settings}`}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.key === "Escape" && onClose()}
        onSubmit={save}
      >
        <h2>{t("settings.title")}</h2>
        <label>
          {t("settings.language")}
          <select
            value={locale}
            onChange={(event) => setLocale(event.target.value)}
          >
            <option value="">{t("settings.sameAsSystem")}</option>
            {LANGUAGES.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("settings.theme")}
          <select
            value={theme}
            onChange={(event) => setTheme(event.target.value)}
          >
            <option value="system">{t("settings.sameAsSystem")}</option>
            <option value="light">{t("settings.themeLight")}</option>
            <option value="dark">{t("settings.themeDark")}</option>
          </select>
        </label>
        <label>
          {t("settings.upload")}
          <select
            value={syncMode}
            onChange={(event) => setSyncMode(event.target.value)}
          >
            <option value="automatic">{t("settings.uploadAutomatic")}</option>
            <option value="manual">{t("settings.uploadManual")}</option>
          </select>
        </label>
        {syncMode === "manual" && (
          <p className={styles.hint}>{t("settings.uploadManualHint")}</p>
        )}
        <label>
          {t("settings.autoSync")}
          <input
            type="number"
            min={0}
            max={1440}
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
          />
        </label>
        <fieldset className={styles.github}>
          <legend>{t("settings.github")}</legend>
          <GitHubAccount />
        </fieldset>
        <label>
          {t("settings.token")}
          <input
            type="password"
            autoComplete="off"
            value={token}
            placeholder={hasToken ? t("settings.tokenStored") : ""}
            onChange={(event) => setToken(event.target.value)}
          />
        </label>
        {hasToken && (
          <button
            type="button"
            className={styles.inline}
            onClick={() => void removeToken()}
          >
            {t("settings.removeToken")}
          </button>
        )}
        {vaultOpen && (
          <label>
            {t("settings.propertiesInDocument")}
            <select
              value={display === "source" ? "source" : "hidden"}
              onChange={(event) =>
                setDisplay(event.target.value as PropertiesDisplay)
              }
            >
              <option value="hidden">{t("settings.propertiesHidden")}</option>
              <option value="source">{t("settings.propertiesSource")}</option>
            </select>
          </label>
        )}
        {vaultOpen && (
          <>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={spellcheck}
                onChange={(event) => setSpellcheck(event.target.checked)}
              />
              {t("settings.spellcheck")}
            </label>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={vimMode}
                onChange={(event) => setVimMode(event.target.checked)}
              />
              {t("settings.vimMode")}
            </label>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={livePreview}
                onChange={(event) => setLivePreview(event.target.checked)}
              />
              {t("settings.livePreview")}
            </label>
            {onHotkeys && (
              <button
                type="button"
                className={styles.inline}
                onClick={onHotkeys}
              >
                {t("hotkeys.title")}
              </button>
            )}
            {onFilesAndLinks && (
              <button
                type="button"
                className={styles.inline}
                onClick={onFilesAndLinks}
              >
                {t("filesAndLinks.title")}
              </button>
            )}
            {onAppearance && (
              <button
                type="button"
                className={styles.inline}
                onClick={onAppearance}
              >
                {t("appearance.title")}
              </button>
            )}
          </>
        )}
        {!vaultOpen ? null : status?.isRepository ? (
          <label>
            {t("settings.remote")}
            <input
              value={remote}
              placeholder="https://github.com/user/notes.git"
              onChange={(event) => setRemote(event.target.value)}
            />
          </label>
        ) : (
          <button
            type="button"
            className={styles.inline}
            onClick={() => void versionFolder()}
          >
            {t("settings.versionFolder")}
          </button>
        )}
        <div className={dialogStyles.actions}>
          <button type="button" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button type="submit" className={dialogStyles.primary}>
            {t("settings.save")}
          </button>
        </div>
        {version && (
          <p className={styles.version}>{t("settings.version", { version })}</p>
        )}
      </form>
    </div>
  );
}
