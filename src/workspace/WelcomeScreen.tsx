import { open } from "@tauri-apps/plugin-dialog";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { notesGateway } from "../notes/gateway/notesGateway";
import { useVault } from "../notes/store/vaultStore";
import { usePreferences } from "../preferences/store/preferencesStore";
import { useAccount } from "../sync/store/accountStore";
import { GitHubAccount } from "../sync/ui/GitHubAccount";
import { RepositoryPicker } from "../sync/ui/RepositoryPicker";
import type { CapabilitiesView } from "../shared/bindings/CapabilitiesView";
import { BusyOverlay } from "../shared/ui/BusyOverlay";
import { ConfirmDialog, DialogFrame } from "../shared/ui/Dialog";
import dialogStyles from "../shared/ui/Dialog.module.css";
import { reportingErrors } from "../shared/ui/notificationStore";
import { usePublication } from "../sync/store/publicationStore";
import { usePlatform } from "./platformStore";
import { SettingsDialog } from "./SettingsDialog";
import { folderName, openVault } from "./vaults";
import styles from "./WelcomeScreen.module.css";

export function WelcomeScreen() {
  const { t } = useTranslation();
  const preferences = usePreferences((state) => state.preferences);
  const capabilities = usePlatform((state) => state.capabilities);
  const recentVaults = preferences?.recentVaults ?? [];
  const [form, setForm] = useState<"clone" | "create" | "settings" | null>(
    null,
  );
  const [cloning, setCloning] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    void reportingErrors(() => usePreferences.getState().load());
  }, []);

  const chooseFolder = async () => {
    const folder = await open({
      directory: true,
      title: t("welcome.openFolder"),
    });
    if (typeof folder === "string") {
      await openVault(folder);
    }
  };

  const deleteVault = async (path: string) => {
    setDeleting(null);
    await reportingErrors(async () =>
      usePreferences.setState({
        preferences: await notesGateway.deleteVault(path),
      }),
    );
  };

  const clone = async (capabilities: CapabilitiesView, url: string) => {
    const parent = await destinationFolder(
      capabilities,
      t("welcome.cloneDestination"),
    );
    if (parent === null) {
      return;
    }
    setCloning(true);
    await reportingErrors(() => useVault.getState().clone(url, parent));
    setCloning(false);
  };

  return (
    <>
      <main className={styles.welcome} inert={cloning}>
        <button
          type="button"
          className={styles.settings}
          title={t("settings.title")}
          aria-label={t("settings.title")}
          onClick={() => setForm("settings")}
        >
          ⚙
        </button>
        {form === "settings" && (
          <SettingsDialog onClose={() => setForm(null)} />
        )}
        <img className={styles.logo} src="/arbolog.svg" alt="" />
        <h1>{t("welcome.title")}</h1>
        <p className={styles.subtitle}>{t("welcome.subtitle")}</p>
        {capabilities && (
          <div className={styles.actions}>
            {capabilities.canOpenFolders && (
              <button
                type="button"
                className={styles.primary}
                onClick={chooseFolder}
              >
                {t("welcome.openFolder")}
              </button>
            )}
            <button type="button" onClick={() => setForm("create")}>
              {t("welcome.createVault")}
            </button>
            <button type="button" onClick={() => setForm("clone")}>
              {t("welcome.cloneRepository")}
            </button>
          </div>
        )}
        {capabilities && form === "clone" && (
          <CloneForm
            capabilities={capabilities}
            onClone={(url) => clone(capabilities, url)}
            onCancel={() => setForm(null)}
          />
        )}
        {capabilities && form === "create" && (
          <CreateVaultDialog
            onSubmit={(name, alsoOnGitHub) => {
              setForm(null);
              void createVault(
                capabilities,
                name,
                alsoOnGitHub,
                t("welcome.createVaultDestination"),
              );
            }}
            onCancel={() => setForm(null)}
          />
        )}
        <section className={styles.recent}>
          <h2>{t("welcome.recentVaults")}</h2>
          {recentVaults.length === 0 ? (
            <p className={styles.muted}>{t("welcome.noRecentVaults")}</p>
          ) : (
            <ul>
              {recentVaults.map((path) => (
                <li key={path}>
                  <button type="button" onClick={() => openVault(path)}>
                    <strong>{folderName(path)}</strong>
                    <span className={styles.muted}>{path}</span>
                  </button>
                  {capabilities?.managedVaultsFolder != null && (
                    <button
                      type="button"
                      className={styles.delete}
                      aria-label={t("welcome.deleteVault", {
                        name: folderName(path),
                      })}
                      title={t("welcome.deleteVault", {
                        name: folderName(path),
                      })}
                      onClick={() => setDeleting(path)}
                    >
                      <TrashIcon />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      {deleting !== null && (
        <ConfirmDialog
          title={t("welcome.deleteVaultTitle", { name: folderName(deleting) })}
          message={t("welcome.deleteVaultMessage")}
          confirmLabel={t("welcome.delete")}
          onConfirm={() => void deleteVault(deleting)}
          onCancel={() => setDeleting(null)}
        />
      )}
      {cloning && (
        <BusyOverlay
          message={t("welcome.cloning")}
          detail={t("welcome.cloningDetail")}
        />
      )}
    </>
  );
}

async function createVault(
  capabilities: CapabilitiesView,
  name: string,
  alsoOnGitHub: boolean,
  title: string,
) {
  const parent = await destinationFolder(capabilities, title);
  if (parent === null) {
    return;
  }
  await reportingErrors(async () => {
    await useVault.getState().createVault(parent, name);
    if (alsoOnGitHub) {
      usePublication.getState().show();
    }
  });
}

async function destinationFolder(
  capabilities: CapabilitiesView,
  title: string,
): Promise<string | null> {
  if (capabilities.managedVaultsFolder !== null) {
    return capabilities.managedVaultsFolder;
  }
  const folder = await open({ directory: true, title });
  return typeof folder === "string" ? folder : null;
}

function CreateVaultDialog({
  onSubmit,
  onCancel,
}: {
  onSubmit: (name: string, alsoOnGitHub: boolean) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [alsoOnGitHub, setAlsoOnGitHub] = useState(true);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() !== "") {
      onSubmit(name.trim(), alsoOnGitHub);
    }
  };
  return (
    <DialogFrame title={t("welcome.createVault")} onCancel={onCancel}>
      <form onSubmit={submit} className={dialogStyles.body}>
        <input
          autoFocus
          aria-label={t("welcome.vaultName")}
          placeholder={t("welcome.vaultName")}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={alsoOnGitHub}
            onChange={(event) => setAlsoOnGitHub(event.target.checked)}
          />
          {t("welcome.alsoOnGitHub")}
        </label>
        <div className={dialogStyles.actions}>
          <button type="button" onClick={onCancel}>
            {t("common.cancel")}
          </button>
          <button type="submit" className={dialogStyles.primary}>
            {t("common.create")}
          </button>
        </div>
      </form>
    </DialogFrame>
  );
}

function CloneForm({
  capabilities,
  onClone,
  onCancel,
}: {
  capabilities: CapabilitiesView;
  onClone: (url: string) => Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [url, setUrl] = useState("");
  const signedIn = useAccount((state) => state.kind === "github_session");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void onClone(url.trim());
  };
  return (
    <form className={styles.clone} onSubmit={submit}>
      <GitHubAccount />
      {signedIn ? (
        <RepositoryPicker selected={url} onPick={setUrl} />
      ) : (
        <p className={styles.muted}>{t("welcome.signInToChoose")}</p>
      )}
      <label>
        {t("welcome.cloneUrl")}
        <input
          required
          value={url}
          placeholder="https://github.com/user/notes.git"
          onChange={(event) => setUrl(event.target.value)}
        />
      </label>
      <div className={styles.actions}>
        <button type="button" onClick={onCancel}>
          {t("common.cancel")}
        </button>
        <button type="submit" className={styles.primary}>
          {capabilities.managedVaultsFolder === null
            ? t("welcome.chooseFolderAndClone")
            : t("welcome.clone")}
        </button>
      </div>
    </form>
  );
}

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
    </svg>
  );
}
