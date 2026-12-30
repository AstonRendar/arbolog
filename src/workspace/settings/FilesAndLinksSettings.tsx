import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFilesAndLinks } from "../../notes/store/filesAndLinksStore";
import type { FilesAndLinksView } from "../../shared/bindings/FilesAndLinksView";
import { reportingErrors } from "../../shared/ui/notificationStore";
import { SettledInput, SettledTextarea } from "./SettledField";
import styles from "./SettingsDialog.module.css";

export function FilesAndLinksSettings() {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<FilesAndLinksView>(savedSettings);

  const edit = (changes: Partial<FilesAndLinksView>) => {
    const edited = { ...settings, ...changes };
    setSettings(edited);
    if (!awaitsFolder(edited)) {
      void reportingErrors(() => useFilesAndLinks.getState().change(edited));
    }
  };

  return (
    <>
      <label>
        {t("filesAndLinks.newFileLocation")}
        <select
          value={settings.newFileLocation}
          onChange={(event) => edit({ newFileLocation: event.target.value })}
        >
          <option value="root">{t("filesAndLinks.locationRoot")}</option>
          <option value="current">{t("filesAndLinks.locationCurrent")}</option>
          <option value="folder">{t("filesAndLinks.locationFolder")}</option>
        </select>
      </label>
      {settings.newFileLocation === "folder" && (
        <label>
          {t("filesAndLinks.newFileFolder")}
          <SettledInput
            value={settings.newFileFolder}
            required
            onSettle={(newFileFolder) => edit({ newFileFolder })}
          />
        </label>
      )}
      <label>
        {t("filesAndLinks.linkFormat")}
        <select
          value={settings.linkFormat}
          onChange={(event) => edit({ linkFormat: event.target.value })}
        >
          <option value="shortest">{t("filesAndLinks.linkShortest")}</option>
          <option value="relative">{t("filesAndLinks.linkRelative")}</option>
          <option value="absolute">{t("filesAndLinks.linkAbsolute")}</option>
        </select>
      </label>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={!settings.markdownLinks}
          onChange={(event) => edit({ markdownLinks: !event.target.checked })}
        />
        {t("filesAndLinks.wikilinks")}
      </label>
      <label>
        {t("filesAndLinks.attachmentFolder")}
        <SettledInput
          value={settings.attachmentFolder}
          placeholder="/"
          onSettle={(attachmentFolder) => edit({ attachmentFolder })}
        />
      </label>
      <label>
        {t("filesAndLinks.excluded")}
        <SettledTextarea
          rows={3}
          value={settings.excluded.join("\n")}
          onSettle={(filters) => edit({ excluded: linesOf(filters) })}
        />
      </label>
      <label>
        {t("filesAndLinks.trash")}
        <select
          value={settings.trash}
          onChange={(event) => edit({ trash: event.target.value })}
        >
          <option value="system">{t("filesAndLinks.trashSystem")}</option>
          <option value="local">{t("filesAndLinks.trashLocal")}</option>
          <option value="none">{t("filesAndLinks.trashNone")}</option>
        </select>
      </label>
    </>
  );
}

function awaitsFolder(settings: FilesAndLinksView): boolean {
  return (
    settings.newFileLocation === "folder" &&
    settings.newFileFolder.trim() === ""
  );
}

function linesOf(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

function savedSettings(): FilesAndLinksView {
  const {
    newFileLocation,
    newFileFolder,
    linkFormat,
    markdownLinks,
    attachmentFolder,
    excluded,
    trash,
  } = useFilesAndLinks.getState();
  return {
    newFileLocation,
    newFileFolder,
    linkFormat,
    markdownLinks,
    attachmentFolder,
    excluded,
    trash,
  };
}
