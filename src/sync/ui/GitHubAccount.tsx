import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { SignInView } from "../../shared/bindings/SignInView";
import { reportingErrors } from "../../shared/ui/notificationStore";
import { useAccount } from "../store/accountStore";
import styles from "./GitHubAccount.module.css";

async function enterCode({ userCode, verificationUri }: SignInView) {
  await navigator.clipboard?.writeText(userCode).catch(() => undefined);
  await openUrl(verificationUri);
}

export function GitHubAccount() {
  const { t } = useTranslation();
  const kind = useAccount((state) => state.kind);
  const signIn = useAccount((state) => state.signIn);

  useEffect(() => {
    void reportingErrors(() => useAccount.getState().load());
  }, []);

  useEffect(() => () => useAccount.getState().cancelSignIn(), []);

  if (signIn !== null) {
    return (
      <section className={styles.account} aria-live="polite">
        <p>{t("sync.account.enterCode")}</p>
        <output className={styles.code}>{signIn.userCode}</output>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.primary}
            onClick={() => void reportingErrors(() => enterCode(signIn))}
          >
            {t("sync.account.openGitHub")}
          </button>
          <button
            type="button"
            onClick={() => useAccount.getState().cancelSignIn()}
          >
            {t("common.cancel")}
          </button>
        </div>
        <p className={styles.pasteHint}>{t("sync.account.pasteHint")}</p>
        <p className={styles.muted}>{t("sync.account.waiting")}</p>
      </section>
    );
  }

  if (kind === "github_session") {
    return (
      <section className={styles.account}>
        <p className={styles.signedIn}>{t("sync.account.signedIn")}</p>
        <div className={styles.actions}>
          <button
            type="button"
            onClick={() =>
              void reportingErrors(() => useAccount.getState().signOut())
            }
          >
            {t("sync.account.signOut")}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.account}>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primary}
          onClick={() =>
            void reportingErrors(() => useAccount.getState().startSignIn())
          }
        >
          {t("sync.account.signIn")}
        </button>
      </div>
    </section>
  );
}
