import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import type { ErrorView } from "../../shared/bindings/ErrorView";
import type { PublicationPreviewView } from "../../shared/bindings/PublicationPreviewView";
import { isErrorView } from "../../shared/gateway/call";
import { DialogFrame } from "../../shared/ui/Dialog";
import dialogStyles from "../../shared/ui/Dialog.module.css";
import {
  reportingErrors,
  useNotifications,
} from "../../shared/ui/notificationStore";
import { syncGateway } from "../gateway/syncGateway";
import { useAccount } from "../store/accountStore";
import { useSync } from "../store/syncStore";
import { GitHubAccount } from "./GitHubAccount";
import styles from "./PublishDialog.module.css";
import { suggestedRepositoryName } from "./repositoryName";

/** Creates a repository in the account for the open vault and uploads its notes. */
export function PublishDialog({
  vaultName,
  onClose,
}: {
  vaultName: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const connected = useAccount(
    (state) => state.kind !== null && state.kind !== "none",
  );
  const [name, setName] = useState(suggestedRepositoryName(vaultName));
  const [isPrivate, setIsPrivate] = useState(true);
  const [preview, setPreview] = useState<PublicationPreviewView | null>(null);
  const [failure, setFailure] = useState<ErrorView | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    void reportingErrors(async () =>
      setPreview(await syncGateway.previewPublication()),
    );
    void reportingErrors(() => useAccount.getState().load());
  }, []);

  const publish = async () => {
    setFailure(null);
    setCreating(true);
    try {
      const repository = await syncGateway.publishVault(name.trim(), isPrivate);
      onClose();
      await reportingErrors(async () => {
        await useSync.getState().refresh();
        await useSync.getState().synchronize();
        useNotifications
          .getState()
          .inform("publish.done", { name: repository.fullName });
      });
    } catch (error) {
      setCreating(false);
      setFailure(
        isErrorView(error)
          ? error
          : { code: "unexpected", params: { detail: String(error) } },
      );
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void publish();
  };

  const allow = () =>
    reportingErrors(async () => {
      const { manageUrl } = await syncGateway.listAuthorizedRepositories();
      await openUrl(manageUrl);
    });

  const oversized = preview?.oversized ?? [];

  return (
    <DialogFrame title={t("publish.title")} onCancel={onClose}>
      <form className={dialogStyles.body} onSubmit={submit}>
        <p>{t("publish.explanation")}</p>
        {connected ? (
          <>
            <label className={styles.field}>
              {t("publish.name")}
              <input
                autoFocus
                required
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(event) => setIsPrivate(event.target.checked)}
              />
              {t("publish.private")}
            </label>
            {!isPrivate && (
              <p className={styles.warning}>{t("publish.publicWarning")}</p>
            )}
            {preview && (
              <p className={styles.muted}>
                {t("publish.files", { count: preview.files })}
              </p>
            )}
            {oversized.length > 0 && (
              <div className={styles.warning}>
                <p>{t("publish.oversized")}</p>
                <ul>
                  {oversized.map((path) => (
                    <li key={path}>{path}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : (
          <>
            <p>{t("publish.signInFirst")}</p>
            <GitHubAccount />
          </>
        )}
        {failure && (
          <div role="alert" className={styles.warning}>
            <p>{t(`errors.${failure.code}`, failure.params)}</p>
            {failure.code === "repository_creation_not_allowed" && (
              <button type="button" onClick={() => void allow()}>
                {t("publish.allow")}
              </button>
            )}
          </div>
        )}
        <div className={dialogStyles.actions}>
          <button type="button" onClick={onClose}>
            {t("common.cancel")}
          </button>
          {connected && (
            <button
              type="submit"
              className={dialogStyles.primary}
              disabled={creating || oversized.length > 0}
            >
              {creating ? t("publish.creating") : t("publish.create")}
            </button>
          )}
        </div>
      </form>
    </DialogFrame>
  );
}
