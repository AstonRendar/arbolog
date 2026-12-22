import { openUrl } from "@tauri-apps/plugin-opener";
import type { Diagnosis } from "../shared/errors/diagnosis";
import { issueUrl } from "../shared/errors/issue";
import type { NotificationAction } from "../shared/ui/Notifications";
import type { Notification } from "../shared/ui/notificationStore";
import { syncGateway } from "../sync/gateway/syncGateway";
import { useSync } from "../sync/store/syncStore";
import { usePlatform } from "./platformStore";

const GITHUB = "https://github.com/";
const REPORTABLE = new Set([
  "errors.unexpected",
  "errors.io",
  "errors.credentials_unavailable",
]);

/** What the user can do about an error, when Arbolog knows. */
export function errorHelp(
  notification: Notification,
): NotificationAction | null {
  if (notification.key === "errors.auth_failed" && isOnGitHub()) {
    return { label: "help.giveAccess", run: chooseRepositories };
  }
  const { diagnosis } = notification;
  if (diagnosis !== null && REPORTABLE.has(notification.key)) {
    return { label: "help.report", run: () => reportError(diagnosis) };
  }
  return null;
}

export async function reportError(diagnosis: Diagnosis): Promise<void> {
  const capabilities = usePlatform.getState().capabilities;
  await openUrl(issueUrl(diagnosis, capabilities));
}

function isOnGitHub(): boolean {
  const remote = useSync.getState().status?.remote;
  return remote == null || remote.startsWith(GITHUB);
}

async function chooseRepositories(): Promise<void> {
  const { manageUrl } = await syncGateway.listAuthorizedRepositories();
  await openUrl(manageUrl);
}
