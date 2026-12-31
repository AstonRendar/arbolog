import { useTranslation } from "react-i18next";
import {
  useEditorSettings,
  type EditorSettingKey,
} from "../../notes/store/editorSettingsStore";
import {
  usePropertiesDisplay,
  type PropertiesDisplay,
} from "../../notes/store/propertiesDisplayStore";
import { reportingErrors } from "../../shared/ui/notificationStore";
import styles from "./SettingsDialog.module.css";

const TOGGLES: Array<[EditorSettingKey, string]> = [
  ["livePreview", "settings.livePreview"],
  ["spellcheck", "settings.spellcheck"],
  ["vimMode", "settings.vimMode"],
];

export function EditorSettings() {
  const { t } = useTranslation();
  const display = usePropertiesDisplay((state) => state.display);
  const settings = useEditorSettings();

  return (
    <>
      {TOGGLES.map(([key, label]) => (
        <label key={key} className={styles.check}>
          <input
            type="checkbox"
            checked={settings[key]}
            onChange={(event) => {
              const enabled = event.target.checked;
              void reportingErrors(() => settings.change(key, enabled));
            }}
          />
          {t(label)}
        </label>
      ))}
      <label>
        {t("settings.propertiesInDocument")}
        <select
          value={display === "source" ? "source" : "hidden"}
          onChange={(event) => {
            const chosen = event.target.value as PropertiesDisplay;
            void reportingErrors(() =>
              usePropertiesDisplay.getState().change(chosen),
            );
          }}
        >
          <option value="hidden">{t("settings.propertiesHidden")}</option>
          <option value="source">{t("settings.propertiesSource")}</option>
        </select>
      </label>
    </>
  );
}
