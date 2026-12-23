import { useTranslation } from "react-i18next";
import styles from "./Notifications.module.css";
import { Icon } from "./Icon";
import {
  reportingErrors,
  useNotifications,
  type Notification,
} from "./notificationStore";

export type NotificationAction = {
  label: string;
  run: () => Promise<void>;
};

export function Notifications({
  actionFor,
}: {
  actionFor: (notification: Notification) => NotificationAction | null;
}) {
  const { t } = useTranslation();
  const notifications = useNotifications((state) => state.notifications);
  const dismiss = useNotifications((state) => state.dismiss);
  return (
    <div className={styles.stack} aria-live="polite">
      {notifications.map((notification) => (
        <div
          key={`${notification.id}-${notification.flashes}`}
          role={notification.kind === "error" ? "alert" : "status"}
          className={styles.notification}
          data-kind={notification.kind}
          data-flash={notification.flashes > 0 || undefined}
        >
          <div className={styles.message}>
            {t(notification.key, notification.params)}
            <ActionButton action={actionFor(notification)} />
          </div>
          <button
            type="button"
            className={styles.dismiss}
            aria-label={t("common.dismiss")}
            onClick={() => dismiss(notification.id)}
          >
            <Icon name="close" />
          </button>
        </div>
      ))}
    </div>
  );
}

function ActionButton({ action }: { action: NotificationAction | null }) {
  const { t } = useTranslation();
  if (action === null) {
    return null;
  }
  return (
    <button
      type="button"
      className={styles.action}
      onClick={() => void reportingErrors(action.run)}
    >
      {t(action.label)}
    </button>
  );
}
