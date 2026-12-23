import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Icon } from "../../shared/ui/Icon";
import { usePublication } from "../store/publicationStore";
import { useSync } from "../store/syncStore";
import styles from "./SyncStatus.module.css";

export function SyncStatus({
  manual,
  onChooseBranch,
  onSync,
  onNameVersion,
}: {
  manual: boolean;
  onChooseBranch: () => void;
  onSync: () => void;
  onNameVersion: () => void;
}) {
  const { t } = useTranslation();
  const status = useSync((state) => state.status);
  const syncing = useSync((state) => state.syncing);
  const pending = (status?.pendingChanges ?? 0) > 0;
  return (
    <footer className={styles.status}>
      {status?.isRepository && status.branch !== null && (
        <button
          type="button"
          className={styles.branch}
          title={t("sync.chooseBranch")}
          onClick={onChooseBranch}
        >
          <Icon name="branch" small /> {status.branch}
        </button>
      )}
      <span className={styles.summary}>
        {summary().map((part, index) => (
          <Fragment key={index}>
            {index > 0 && " · "}
            {part}
          </Fragment>
        ))}
      </span>
      {status !== null && status.remote === null && (
        <button type="button" onClick={() => usePublication.getState().show()}>
          {t("publish.title")}
        </button>
      )}
      {status?.isRepository && !manual && pending && (
        <button
          type="button"
          title={t("sync.version.name")}
          aria-label={t("sync.version.name")}
          disabled={syncing}
          onClick={onNameVersion}
        >
          <Icon name="tag" />
        </button>
      )}
      {status?.isRepository && (
        <button type="button" disabled={syncing} onClick={onSync}>
          {syncing
            ? t("sync.syncing")
            : t(manual && pending ? "sync.upload" : "sync.now")}
        </button>
      )}
    </footer>
  );

  function summary(): ReactNode[] {
    if (status === null) {
      return [];
    }
    if (!status.isRepository) {
      return [t("sync.notVersioned")];
    }
    const parts: ReactNode[] = [
      t("sync.pending", { count: status.pendingChanges }),
    ];
    if (status.ahead > 0) {
      parts.push(
        <Commits
          icon="arrowUp"
          count={status.ahead}
          label={t("sync.ahead", { count: status.ahead })}
        />,
      );
    }
    if (status.behind > 0) {
      parts.push(
        <Commits
          icon="arrowDown"
          count={status.behind}
          label={t("sync.behind", { count: status.behind })}
        />,
      );
    }
    if (status.remote === null) {
      parts.push(t("sync.localOnly"));
    }
    return parts;
  }
}

function Commits({
  icon,
  count,
  label,
}: {
  icon: "arrowUp" | "arrowDown";
  count: number;
  label: string;
}) {
  return (
    <span
      className={styles.commits}
      role="img"
      aria-label={label}
      title={label}
    >
      <Icon name={icon} small />
      {count}
    </span>
  );
}
