import { useVault } from "../notes/store/vaultStore";
import { usePreferences } from "../preferences/store/preferencesStore";
import { isErrorView } from "../shared/gateway/call";
import {
  reportingErrors,
  useNotifications,
} from "../shared/ui/notificationStore";

/** Opens a vault, forgetting it from the recent ones when its folder is gone. */
export async function openVault(path: string): Promise<void> {
  try {
    await useVault.getState().open(path);
  } catch (error) {
    useNotifications.getState().report(error);
    if (isErrorView(error) && error.code === "vault_not_found") {
      await reportingErrors(() => usePreferences.getState().forgetVault(path));
    }
  }
}

export function folderName(path: string): string {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? path;
}
