import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { notesGateway } from "../notes/gateway/notesGateway";
import { flushEditors } from "../notes/store/editorStore";
import { useVault } from "../notes/store/vaultStore";
import { usePreferences } from "../preferences/store/preferencesStore";
import type { VaultView } from "../shared/bindings/VaultView";
import { reportingErrors } from "../shared/ui/notificationStore";
import { Palette, type PaletteOption } from "../shared/ui/Palette";
import { usePlatform } from "./platformStore";
import { folderName, openVault } from "./vaults";

const MANAGE = "manage";

/** Switches to another vault: every vault in the app storage on mobile, the recent ones on desktop. */
export function VaultPicker({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const current = useVault((state) => state.vault?.path ?? null);
  const managed = usePlatform(
    (state) => state.capabilities?.managedVaultsFolder != null,
  );
  const recentVaults = usePreferences(
    (state) => state.preferences?.recentVaults,
  );
  const [stored, setStored] = useState<VaultView[]>([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (managed) {
      void reportingErrors(async () =>
        setStored(await notesGateway.listVaults()),
      );
    }
  }, [managed]);

  const vaults = managed
    ? stored
    : (recentVaults ?? []).map((path) => ({ path, name: folderName(path) }));
  const needle = query.trim().toLocaleLowerCase();
  const options: PaletteOption[] = [
    ...vaults
      .filter((vault) => vault.name.toLocaleLowerCase().includes(needle))
      .map((vault) => ({
        id: vault.path,
        label: vault.name,
        detail:
          vault.path === current
            ? t("vaults.current")
            : managed
              ? undefined
              : vault.path,
      })),
    { id: MANAGE, label: t("vaults.manage") },
  ];

  const pick = async (option: PaletteOption) => {
    onClose();
    if (option.id === current) {
      return;
    }
    await flushEditors();
    if (option.id === MANAGE) {
      useVault.getState().close();
    } else {
      await openVault(option.id);
    }
  };

  return (
    <Palette
      label={t("vaults.switch")}
      placeholder={t("vaults.placeholder")}
      query={query}
      options={options}
      onQuery={setQuery}
      onPick={(option) => void reportingErrors(() => pick(option))}
      onClose={onClose}
    />
  );
}
