import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppearance } from "../../notes/store/appearanceStore";
import { useVault } from "../../notes/store/vaultStore";
import { usePreferences } from "../../preferences/store/preferencesStore";
import type { AppearanceView } from "../../shared/bindings/AppearanceView";
import { reportingErrors } from "../../shared/ui/notificationStore";
import { SettledInput } from "./SettledField";
import styles from "./SettingsDialog.module.css";

const DEFAULT_ACCENT = "#2f8f6a";

const FONTS = ["textFont", "interfaceFont", "monospaceFont"] as const;

export function AppearanceSettings() {
  const vaultOpen = useVault((state) => state.vault !== null);
  return (
    <>
      <ThemeChoice />
      {vaultOpen && <VaultAppearance />}
    </>
  );
}

function ThemeChoice() {
  const { t } = useTranslation();
  const theme = usePreferences((state) => state.preferences?.theme ?? "system");
  return (
    <label>
      {t("settings.theme")}
      <select
        value={theme}
        onChange={(event) => {
          const chosen = event.target.value;
          void reportingErrors(() =>
            usePreferences.getState().change({ theme: chosen }),
          );
        }}
      >
        <option value="system">{t("settings.sameAsSystem")}</option>
        <option value="light">{t("settings.themeLight")}</option>
        <option value="dark">{t("settings.themeDark")}</option>
      </select>
    </label>
  );
}

function VaultAppearance() {
  const { t } = useTranslation();
  const [appearance, setAppearance] = useState<AppearanceView>(savedAppearance);
  const [sliding, setSliding] = useState(appearance.fontSize);

  const edit = (changes: Partial<AppearanceView>) => {
    const edited = { ...appearance, ...changes };
    setAppearance(edited);
    void reportingErrors(() => useAppearance.getState().change(edited));
  };

  const toggleSnippet = (name: string, enabled: boolean) =>
    edit({
      enabledSnippets: enabled
        ? [...appearance.enabledSnippets, name]
        : appearance.enabledSnippets.filter((snippet) => snippet !== name),
    });

  return (
    <>
      <label>
        {t("appearance.fontSize", { size: sliding })}
        <SettledInput
          type="range"
          min={10}
          max={30}
          value={String(appearance.fontSize)}
          onInput={(event) => setSliding(Number(event.currentTarget.value))}
          onSettle={(size) => edit({ fontSize: Number(size) })}
        />
      </label>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={appearance.accentColor !== ""}
          onChange={(event) =>
            edit({ accentColor: event.target.checked ? DEFAULT_ACCENT : "" })
          }
        />
        {t("appearance.customAccent")}
      </label>
      {appearance.accentColor !== "" && (
        <label>
          {t("appearance.accent")}
          <SettledInput
            type="color"
            value={appearance.accentColor}
            onSettle={(accentColor) => edit({ accentColor })}
          />
        </label>
      )}
      {FONTS.map((font) => (
        <label key={font}>
          {t(`appearance.${font}`)}
          <SettledInput
            value={appearance[font]}
            placeholder={t("appearance.defaultFont")}
            onSettle={(name) => edit({ [font]: name })}
          />
        </label>
      ))}
      <fieldset className={styles.group}>
        <legend>{t("appearance.snippets")}</legend>
        {appearance.snippets.length === 0 ? (
          <p className={styles.hint}>{t("appearance.noSnippets")}</p>
        ) : (
          appearance.snippets.map((name) => (
            <label key={name} className={styles.check}>
              <input
                type="checkbox"
                checked={appearance.enabledSnippets.includes(name)}
                onChange={(event) => toggleSnippet(name, event.target.checked)}
              />
              {name}
            </label>
          ))
        )}
      </fieldset>
    </>
  );
}

function savedAppearance(): AppearanceView {
  const {
    fontSize,
    accentColor,
    textFont,
    monospaceFont,
    interfaceFont,
    enabledSnippets,
    snippets,
  } = useAppearance.getState();
  return {
    fontSize,
    accentColor,
    textFont,
    monospaceFont,
    interfaceFont,
    enabledSnippets,
    snippets,
  };
}
