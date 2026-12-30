import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useVault } from "../../notes/store/vaultStore";
import type { PreferencesUpdate } from "../../preferences/gateway/preferencesGateway";
import { usePreferences } from "../../preferences/store/preferencesStore";
import { reportingErrors } from "../../shared/ui/notificationStore";
import { syncGateway } from "../../sync/gateway/syncGateway";
import { useAccount } from "../../sync/store/accountStore";
import { useSync } from "../../sync/store/syncStore";
import { GitHubAccount } from "../../sync/ui/GitHubAccount";
import { SettledInput } from "./SettledField";
import styles from "./SettingsDialog.module.css";

export function GitHubSettings() {
  const { t } = useTranslation();
  const vaultOpen = useVault((state) => state.vault !== null);
  const preferences = usePreferences((state) => state.preferences);
  const syncMode = preferences?.syncMode ?? "automatic";

  return (
    <>
      <GitHubAccount />
      <TokenForm />
      {vaultOpen && <RepositoryForm />}
      <label>
        {t("settings.upload")}
        <select
          value={syncMode}
          onChange={(event) => change({ syncMode: event.target.value })}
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
        <SettledInput
          type="number"
          required
          min={0}
          max={1440}
          value={String(preferences?.autoSyncMinutes ?? 5)}
          onSettle={(minutes) => change({ autoSyncMinutes: Number(minutes) })}
        />
      </label>
    </>
  );
}

function change(changes: Partial<PreferencesUpdate>) {
  void reportingErrors(() => usePreferences.getState().change(changes));
}

function TokenForm() {
  const { t } = useTranslation();
  const hasToken = useAccount((state) => state.kind === "personal_token");
  const [token, setToken] = useState("");

  const save = (event: FormEvent) => {
    event.preventDefault();
    void reportingErrors(async () => {
      await syncGateway.storeAccessToken(token.trim());
      setToken("");
      await useAccount.getState().load();
    });
  };

  return (
    <form className={styles.field} onSubmit={save}>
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
      <button type="submit" disabled={token.trim() === ""}>
        {t("settings.saveToken")}
      </button>
      {hasToken && (
        <button
          type="button"
          onClick={() =>
            void reportingErrors(() => useAccount.getState().signOut())
          }
        >
          {t("settings.removeToken")}
        </button>
      )}
    </form>
  );
}

function RepositoryForm() {
  const { t } = useTranslation();
  const status = useSync((state) => state.status);
  const [typed, setTyped] = useState<string | null>(null);

  if (!status?.isRepository) {
    return (
      <button
        type="button"
        className={styles.inline}
        onClick={() =>
          void reportingErrors(async () => {
            await syncGateway.initRepository();
            await useSync.getState().refresh();
          })
        }
      >
        {t("settings.versionFolder")}
      </button>
    );
  }

  const shown = typed ?? status.remote ?? "";
  const remote = shown.trim();
  const connect = (event: FormEvent) => {
    event.preventDefault();
    void reportingErrors(async () => {
      await syncGateway.connectRemote(remote);
      await useSync.getState().refresh();
      setTyped(null);
    });
  };

  return (
    <form className={styles.field} onSubmit={connect}>
      <label>
        {t("settings.remote")}
        <input
          value={shown}
          placeholder="https://github.com/user/notes.git"
          onChange={(event) => setTyped(event.target.value)}
        />
      </label>
      <button
        type="submit"
        disabled={remote === "" || remote === status.remote}
      >
        {t("settings.connectRemote")}
      </button>
    </form>
  );
}
