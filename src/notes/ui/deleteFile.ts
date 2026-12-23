import { useNotifications } from "../../shared/ui/notificationStore";
import { useVault } from "../store/vaultStore";

/** Deletes a file or folder and says so, by the name it is shown with. */
export async function deleteFile(path: string, name: string) {
  await useVault.getState().remove(path);
  useNotifications.getState().inform("tree.deleted", { name });
}
