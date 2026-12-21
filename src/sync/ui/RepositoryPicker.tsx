import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { AuthorizedRepositoriesView } from "../../shared/bindings/AuthorizedRepositoriesView";
import { reportingErrors } from "../../shared/ui/notificationStore";
import { syncGateway } from "../gateway/syncGateway";
import styles from "./RepositoryPicker.module.css";

export function RepositoryPicker({
  selected,
  onPick,
}: {
  selected: string;
  onPick: (url: string) => void;
}) {
  const { t } = useTranslation();
  const [listing, setListing] = useState<AuthorizedRepositoriesView | null>(
    null,
  );
  const [filter, setFilter] = useState("");

  const load = () =>
    reportingErrors(async () =>
      setListing(await syncGateway.listAuthorizedRepositories()),
    );

  useEffect(() => {
    void load();
  }, []);

  if (listing === null) {
    return <p className={styles.muted}>{t("sync.repositories.loading")}</p>;
  }

  const query = filter.trim().toLowerCase();
  const shown = listing.repositories.filter((repository) =>
    repository.fullName.toLowerCase().includes(query),
  );
  const manage = () => void openUrl(listing.manageUrl);

  return (
    <section className={styles.picker}>
      {listing.repositories.length === 0 ? (
        <p className={styles.muted}>{t("sync.repositories.none")}</p>
      ) : (
        <>
          <input
            type="search"
            aria-label={t("sync.repositories.filter")}
            placeholder={t("sync.repositories.filter")}
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
          <ul role="listbox" aria-label={t("sync.repositories.title")}>
            {shown.map((repository) => (
              <li
                key={repository.fullName}
                role="option"
                aria-selected={repository.url === selected}
                tabIndex={0}
                onClick={() => onPick(repository.url)}
                onKeyDown={(event) =>
                  event.key === "Enter" && onPick(repository.url)
                }
              >
                <span>{repository.fullName}</span>
                {repository.private && (
                  <span className={styles.muted}>
                    {t("sync.repositories.private")}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <div className={styles.actions}>
        <button type="button" onClick={manage}>
          {t("sync.repositories.manage")}
        </button>
        <button type="button" onClick={() => void load()}>
          {t("sync.repositories.reload")}
        </button>
      </div>
    </section>
  );
}
