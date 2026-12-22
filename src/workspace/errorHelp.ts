import { openUrl } from "@tauri-apps/plugin-opener";
import type { NotificationAction } from "../shared/ui/Notifications";
import type { Notification } from "../shared/ui/notificationStore";
import { syncGateway } from "../sync/gateway/syncGateway";
import { useSync } from "../sync/store/syncStore";

const GITHUB = "https://github.com/";

/** What the user can do about an error, when Arbolog knows. */
export function errorHelp(
  notification: Notification,
): NotificationAction | null {
  if (notification.key === "errors.auth_failed" && isOnGitHub()) {
    return { label: "help.giveAccess", run: chooseRepositories };
  }
  return null;
}

function isOnGitHub(): boolean {
  const remote = useSync.getState().status?.remote;
  return remote == null || remote.startsWith(GITHUB);
}

async function chooseRepositories(): Promise<void> {
  const { manageUrl } = await syncGateway.listAuthorizedRepositories();
  await openUrl(manageUrl);
}
