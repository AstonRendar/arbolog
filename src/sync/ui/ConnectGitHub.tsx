import { openUrl } from "@tauri-apps/plugin-opener";
import { useTranslation } from "react-i18next";
import { reportingErrors } from "../../shared/ui/notificationStore";
import { useAccount } from "../store/accountStore";
import styles from "./ConnectGitHub.module.css";
import { GitHubAccount } from "./GitHubAccount";
import { GitHubMark } from "./GitHubMark";

const SIGN_UP_URL = "https://github.com/signup";

/** First step of someone who has not connected an account yet. */
export function ConnectGitHub({ onSkip }: { onSkip: () => void }) {
  const { t } = useTranslation();
  const signingIn = useAccount((state) => state.signIn !== null);
  if (signingIn) {
    return <GitHubAccount />;
  }
  return (
    <section className={styles.connect}>
      <button
        type="button"
        className={styles.primary}
        onClick={() =>
          void reportingErrors(() => useAccount.getState().startSignIn())
        }
      >
        <GitHubMark />
        {t("welcome.connect.button")}
      </button>
      <p>{t("welcome.connect.why")}</p>
      <button
        type="button"
        className={styles.link}
        onClick={() => void reportingErrors(() => openUrl(SIGN_UP_URL))}
      >
        {t("welcome.connect.createAccount")}
      </button>
      <button type="button" className={styles.skip} onClick={onSkip}>
        {t("welcome.connect.skip")}
      </button>
    </section>
  );
}
