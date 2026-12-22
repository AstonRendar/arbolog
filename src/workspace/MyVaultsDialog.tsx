import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { notesGateway } from "../notes/gateway/notesGateway";
import { flushEditors } from "../notes/store/editorStore";
import { useVault } from "../notes/store/vaultStore";
import { usePreferences } from "../preferences/store/preferencesStore";
import type { KnownVaultView } from "../shared/bindings/KnownVaultView";
import { ConfirmDialog, DialogFrame } from "../shared/ui/Dialog";
import dialogStyles from "../shared/ui/Dialog.module.css";
import { Icon } from "../shared/ui/Icon";
import { reportingErrors } from "../shared/ui/notificationStore";
import styles from "./MyVaultsDialog.module.css";
import { usePlatform } from "./platformStore";
import { openVault } from "./vaults";

/** Every vault known on this device, to switch between them or take them off the list. */
export function MyVaultsDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const current = useVault((state) => state.vault?.path ?? null);
  const managed = usePlatform(
    (state) => state.capabilities?.managedVaultsFolder != null,
  );
  const [vaults, setVaults] = useState<KnownVaultView[]>([]);
  const [query, setQuery] = useState("");
  const [deleting, setDeleting] = useState<KnownVaultView | null>(null);

  const load = () =>
    reportingErrors(async () => setVaults(await notesGateway.listVaults()));

  useEffect(() => {
    void load();
  }, []);

  const needle = query.trim().toLocaleLowerCase();
  const matching = vaults.filter((vault) =>
    `${vault.name} ${vault.remote ?? ""}`.toLocaleLowerCase().includes(needle),
  );

  const pick = (path: string) => {
    onClose();
    if (path !== current) {
      void reportingErrors(async () => {
        await flushEditors();
        await openVault(path);
      });
    }
  };

  const add = () => {
    onClose();
    void reportingErrors(async () => {
      await flushEditors();
      useVault.getState().close();
    });
  };

  const remove = async (path: string) => {
    setDeleting(null);
    await reportingErrors(async () => {
      if (managed) {
        usePreferences.setState({
          preferences: await notesGateway.deleteVault(path),
        });
      } else {
        await usePreferences.getState().forgetVault(path);
      }
    });
    await load();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const [first] = matching;
    if (first) {
      pick(first.path);
    }
  };

  if (deleting !== null) {
    return (
      <ConfirmDialog
        title={t("welcome.deleteVaultTitle", { name: deleting.name })}
        message={t("welcome.deleteVaultMessage")}
        confirmLabel={t("welcome.delete")}
        onConfirm={() => void remove(deleting.path)}
        onCancel={() => setDeleting(null)}
      />
    );
  }

  return (
    <DialogFrame title={t("vaults.mine")} onCancel={onClose}>
      <form className={dialogStyles.body} onSubmit={submit}>
        <input
          type="search"
          autoFocus
          aria-label={t("vaults.placeholder")}
          placeholder={t("vaults.placeholder")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <ul className={styles.vaults}>
          {matching.map((vault) => {
            const label = managed
              ? t("welcome.deleteVault", { name: vault.name })
              : t("vaults.forget", { name: vault.name });
            return (
              <li key={vault.path}>
                <button
                  type="button"
                  className={styles.vault}
                  aria-current={vault.path === current}
                  title={vault.path}
                  onClick={() => pick(vault.path)}
                >
                  <strong>{vault.name}</strong>
                  {vault.path === current && (
                    <span className={styles.current}>
                      {t("vaults.current")}
                    </span>
                  )}
                  <small>
                    {vault.missing
                      ? t("vaults.missing")
                      : (vault.remote ?? t("vaults.onlyHere"))}
                  </small>
                </button>
                {vault.path !== current && (
                  <button
                    type="button"
                    className={styles.remove}
                    aria-label={label}
                    title={label}
                    onClick={() =>
                      managed ? setDeleting(vault) : void remove(vault.path)
                    }
                  >
                    <Icon name={managed ? "trash" : "close"} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {matching.length === 0 && (
          <p className={styles.muted}>
            {t(vaults.length === 0 ? "welcome.noRecentVaults" : "vaults.none")}
          </p>
        )}
        {!managed && vaults.length > 0 && (
          <p className={styles.muted}>{t("vaults.forgetHint")}</p>
        )}
        <div className={dialogStyles.actions}>
          {current !== null && (
            <button type="button" onClick={add}>
              {t("vaults.add")}
            </button>
          )}
          <button type="button" onClick={onClose}>
            {t("common.close")}
          </button>
        </div>
      </form>
    </DialogFrame>
  );
}
