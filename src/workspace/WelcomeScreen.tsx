import { open } from "@tauri-apps/plugin-dialog";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useVault } from "../notes/store/vaultStore";
import { usePreferences } from "../preferences/store/preferencesStore";
import { useAccount } from "../sync/store/accountStore";
import { ConnectGitHub } from "../sync/ui/ConnectGitHub";
import { GitHubAccount } from "../sync/ui/GitHubAccount";
import { RepositoryPicker } from "../sync/ui/RepositoryPicker";
import type { CapabilitiesView } from "../shared/bindings/CapabilitiesView";
import type { RemoteBranchesView } from "../shared/bindings/RemoteBranchesView";
import { Icon } from "../shared/ui/Icon";
import { BusyOverlay } from "../shared/ui/BusyOverlay";
import { DialogFrame } from "../shared/ui/Dialog";
import dialogStyles from "../shared/ui/Dialog.module.css";
import { useDismissible } from "../shared/ui/dismissals";
import { reportingErrors } from "../shared/ui/notificationStore";
import { syncGateway } from "../sync/gateway/syncGateway";
import { usePublication } from "../sync/store/publicationStore";
import { CloneBranchPicker } from "./CloneBranchPicker";
import { MyVaultsDialog } from "./MyVaultsDialog";
import { usePlatform } from "./platformStore";
import { SettingsDialog } from "./settings/SettingsDialog";
import { folderName, openVault } from "./vaults";
import styles from "./WelcomeScreen.module.css";

const MAX_RECENT_VAULTS = 5;
const WITHOUT_GITHUB_KEY = "arbolog:without-github";

export function WelcomeScreen() {
  const { t } = useTranslation();
  const preferences = usePreferences((state) => state.preferences);
  const capabilities = usePlatform((state) => state.capabilities);
  const recentVaults = (preferences?.knownVaults ?? []).slice(
    0,
    MAX_RECENT_VAULTS,
  );
  const [form, setForm] = useState<
    "clone" | "create" | "settings" | "vaults" | null
  >(null);
  const [busy, setBusy] = useState<"branches" | "clone" | null>(null);
  const [choosing, setChoosing] = useState<{
    url: string;
    remote: RemoteBranchesView;
  } | null>(null);

  const [skipped, setSkipped] = useState(
    () => localStorage.getItem(WITHOUT_GITHUB_KEY) !== null,
  );
  const connecting = useAccount((state) => state.kind === "none") && !skipped;

  const continueWithoutGitHub = () => {
    localStorage.setItem(WITHOUT_GITHUB_KEY, "true");
    setSkipped(true);
  };

  useEffect(() => {
    void reportingErrors(() => useAccount.getState().load());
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

  const chooseBranch = async (capabilities: CapabilitiesView, url: string) => {
    setBusy("branches");
    const remote = await reportingErrors(() =>
      syncGateway.listRemoteBranches(url),
    );
    setBusy(null);
    if (remote === undefined) {
      return;
    }
    if (remote.branches.length > 1) {
      setChoosing({ url, remote });
    } else {
      await clone(capabilities, url, null);
    }
  };

  const clone = async (
    capabilities: CapabilitiesView,
    url: string,
    branch: string | null,
  ) => {
    const parent = await destinationFolder(
      capabilities,
      t("welcome.cloneDestination"),
    );
    if (parent === null) {
      return;
    }
    setBusy("clone");
    await reportingErrors(() => useVault.getState().clone(url, branch, parent));
    setBusy(null);
  };

  return (
    <>
      <main className={styles.welcome} inert={busy !== null}>
        <button
          type="button"
          className={styles.settings}
          title={t("settings.title")}
          aria-label={t("settings.title")}
          onClick={() => setForm("settings")}
        >
          <Icon name="settings" />
        </button>
        {form === "settings" && (
          <SettingsDialog onClose={() => setForm(null)} />
        )}
        <img className={styles.logo} src="/arbolog.svg" alt="" />
        <h1>{t("welcome.title")}</h1>
        <p className={styles.subtitle}>{t("welcome.subtitle")}</p>
        {connecting && <ConnectGitHub onSkip={continueWithoutGitHub} />}
        {capabilities && !connecting && (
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
            busy={busy !== null}
            onClone={(url) => chooseBranch(capabilities, url)}
            onCancel={() => setForm(null)}
          />
        )}
        {capabilities && choosing && (
          <CloneBranchPicker
            remote={choosing.remote}
            onPick={(branch) => {
              setChoosing(null);
              void clone(capabilities, choosing.url, branch);
            }}
            onClose={() => setChoosing(null)}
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
        {(!connecting || recentVaults.length > 0) && (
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
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className={styles.mine}
              onClick={() => setForm("vaults")}
            >
              {t("vaults.mine")}
            </button>
          </section>
        )}
        {form === "vaults" && <MyVaultsDialog onClose={() => setForm(null)} />}
      </main>
      {busy === "branches" && (
        <BusyOverlay
          message={t("welcome.checkingBranches")}
          detail={t("welcome.checkingBranchesDetail")}
        />
      )}
      {busy === "clone" && (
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
  busy,
  onClone,
  onCancel,
}: {
  capabilities: CapabilitiesView;
  busy: boolean;
  onClone: (url: string) => Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [url, setUrl] = useState("");
  useDismissible(onCancel, !busy);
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
