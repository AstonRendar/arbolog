import type { i18n } from "i18next";
import { useEffect } from "react";
import { I18nextProvider } from "react-i18next";
import { useVault } from "../notes/store/vaultStore";
import { usePreferences } from "../preferences/store/preferencesStore";
import { applyTheme } from "../preferences/ui/applyTheme";
import { resolveLocale } from "../shared/i18n";
import { Notifications } from "../shared/ui/Notifications";
import { reportingErrors } from "../shared/ui/notificationStore";
import { deepLinkGateway } from "../shared/gateway/deepLinkGateway";
import { AppShell } from "./AppShell";
import { followArbologLink } from "./followArbologLink";
import { CrashBoundary } from "./CrashBoundary";
import { errorHelp } from "./errorHelp";
import { usePlatform } from "./platformStore";
import { watchUncaughtErrors } from "./uncaughtErrors";
import { useBackButton } from "./useBackButton";
import { WelcomeScreen } from "./WelcomeScreen";

export function Workspace({ i18n }: { i18n: i18n }) {
  const vault = useVault((state) => state.vault);
  const locale = usePreferences((state) => state.preferences?.locale);
  const theme = usePreferences((state) => state.preferences?.theme);

  useEffect(() => {
    void reportingErrors(() => usePreferences.getState().load());
    void reportingErrors(() => usePlatform.getState().load());
  }, []);

  useEffect(() => watchUncaughtErrors(), []);

  useEffect(() => followArbologLinks(), []);

  useBackButton();

  useEffect(() => {
    void i18n.changeLanguage(locale ?? resolveLocale(navigator.languages));
  }, [i18n, locale]);

  useEffect(() => applyTheme(theme), [theme]);

  return (
    <I18nextProvider i18n={i18n}>
      <CrashBoundary>{vault ? <AppShell /> : <WelcomeScreen />}</CrashBoundary>
      <Notifications actionFor={errorHelp} />
    </I18nextProvider>
  );
}

function followArbologLinks(): () => void {
  const follow = (urls: string[]) => {
    for (const url of urls) {
      void reportingErrors(() => followArbologLink(url));
    }
  };
  let stop: (() => void) | null = null;
  let stopped = false;
  void reportingErrors(async () => {
    const listening = await deepLinkGateway.listen(follow);
    if (stopped) {
      listening();
    } else {
      stop = listening;
    }
    follow(await deepLinkGateway.received());
  });
  return () => {
    stopped = true;
    stop?.();
  };
}
