import { useNotifications } from "../shared/ui/notificationStore";

const HARMLESS = /^ResizeObserver loop/;

/** Shows the errors nobody handled, so they can be reported instead of going unnoticed. */
export function watchUncaughtErrors(): () => void {
  const failed = (event: ErrorEvent) => {
    if (!HARMLESS.test(event.message)) {
      useNotifications.getState().report(event.error);
    }
  };
  const rejected = (event: PromiseRejectionEvent) =>
    useNotifications.getState().report(event.reason);
  window.addEventListener("error", failed);
  window.addEventListener("unhandledrejection", rejected);
  return () => {
    window.removeEventListener("error", failed);
    window.removeEventListener("unhandledrejection", rejected);
  };
}
