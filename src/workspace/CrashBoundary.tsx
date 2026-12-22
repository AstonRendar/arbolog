import { Component, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { diagnose, type Diagnosis } from "../shared/errors/diagnosis";
import styles from "./CrashBoundary.module.css";
import { reportError } from "./errorHelp";

type CrashState = { diagnosis: Diagnosis | null };

/** Keeps a failure while drawing from leaving an empty window. */
export class CrashBoundary extends Component<
  { children: ReactNode },
  CrashState
> {
  state: CrashState = { diagnosis: null };

  static getDerivedStateFromError(error: unknown): CrashState {
    return { diagnosis: diagnose(error) };
  }

  render() {
    const { diagnosis } = this.state;
    return diagnosis ? (
      <CrashScreen diagnosis={diagnosis} />
    ) : (
      this.props.children
    );
  }
}

function CrashScreen({ diagnosis }: { diagnosis: Diagnosis }) {
  const { t } = useTranslation();
  return (
    <main className={styles.crash} role="alert">
      <h1>{t("crash.title")}</h1>
      <p>{t("crash.message")}</p>
      <div className={styles.actions}>
        <button type="button" onClick={() => window.location.reload()}>
          {t("crash.reload")}
        </button>
        <button type="button" onClick={() => void reportError(diagnosis)}>
          {t("help.report")}
        </button>
      </div>
      <p className={styles.privacy}>{t("crash.privacy")}</p>
    </main>
  );
}
