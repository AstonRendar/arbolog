import { useTranslation } from "react-i18next";
import { usePreferences } from "../../preferences/store/preferencesStore";
import { reportingErrors } from "../../shared/ui/notificationStore";
import { usePlatform } from "../platformStore";
import styles from "./SettingsDialog.module.css";

const LANGUAGES = [
  ["en", "English"],
  ["es", "Español"],
  ["zh-CN", "简体中文"],
  ["ca", "Català"],
] as const;

export function GeneralSettings() {
  const { t } = useTranslation();
  const locale = usePreferences((state) => state.preferences?.locale ?? "");
  const version = usePlatform((state) => state.capabilities?.version);

  return (
    <>
      <label>
        {t("settings.language")}
        <select
          value={locale}
          onChange={(event) => {
            const chosen = event.target.value || null;
            void reportingErrors(() =>
              usePreferences.getState().change({ locale: chosen }),
            );
          }}
        >
          <option value="">{t("settings.sameAsSystem")}</option>
          {LANGUAGES.map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {version && (
        <p className={styles.hint}>{t("settings.version", { version })}</p>
      )}
    </>
  );
}
