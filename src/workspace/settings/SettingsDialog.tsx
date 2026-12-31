import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useVault } from "../../notes/store/vaultStore";
import dialogStyles from "../../shared/ui/Dialog.module.css";
import { useDismissible } from "../../shared/ui/dismissals";
import { Icon } from "../../shared/ui/Icon";
import type { IconName } from "../../shared/ui/icons";
import type { Command } from "../commands";
import { AppearanceSettings } from "./AppearanceSettings";
import { EditorSettings } from "./EditorSettings";
import { FilesAndLinksSettings } from "./FilesAndLinksSettings";
import { GeneralSettings } from "./GeneralSettings";
import { GitHubSettings } from "./GitHubSettings";
import { HotkeySettings } from "./HotkeySettings";
import styles from "./SettingsDialog.module.css";

export type SettingsSection =
  "general" | "editor" | "appearance" | "filesAndLinks" | "github" | "hotkeys";

const SECTIONS: Record<
  SettingsSection,
  { icon: IconName; label: string; ofTheVault: boolean }
> = {
  general: { icon: "settings", label: "settings.general", ofTheVault: false },
  editor: { icon: "pencil", label: "settings.editor", ofTheVault: true },
  appearance: { icon: "palette", label: "appearance.title", ofTheVault: false },
  filesAndLinks: {
    icon: "folder",
    label: "filesAndLinks.title",
    ofTheVault: true,
  },
  github: { icon: "branch", label: "settings.github", ofTheVault: false },
  hotkeys: { icon: "keyboard", label: "hotkeys.title", ofTheVault: true },
};

export function SettingsDialog({
  section: initialSection = "general",
  commands = [],
  onClose,
}: {
  section?: SettingsSection;
  commands?: Command[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const vaultOpen = useVault((state) => state.vault !== null);
  const [section, setSection] = useState(initialSection);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => dialog.current?.focus(), []);

  const close = () => {
    settleTheFieldInUse();
    onClose();
  };
  useDismissible(close);

  const panels: Record<SettingsSection, ReactNode> = {
    general: <GeneralSettings />,
    editor: <EditorSettings />,
    appearance: <AppearanceSettings />,
    filesAndLinks: <FilesAndLinksSettings />,
    github: <GitHubSettings />,
    hotkeys: <HotkeySettings commands={commands} />,
  };
  const shown = (Object.keys(SECTIONS) as SettingsSection[]).filter(
    (option) => vaultOpen || !SECTIONS[option].ofTheVault,
  );
  const title = t(SECTIONS[section].label);

  return (
    <div
      className={`${dialogStyles.backdrop} ${styles.backdrop}`}
      onClick={close}
    >
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={t("settings.title")}
        className={styles.window}
        onClick={(event) => event.stopPropagation()}
      >
        <div
          role="tablist"
          aria-label={t("settings.title")}
          className={styles.sections}
        >
          {shown.map((option) => {
            const { icon, label } = SECTIONS[option];
            return (
              <button
                key={option}
                type="button"
                role="tab"
                aria-label={t(label)}
                title={t(label)}
                aria-selected={section === option}
                onClick={() => setSection(option)}
              >
                <Icon name={icon} />
                <span>{t(label)}</span>
              </button>
            );
          })}
        </div>
        <section className={styles.panel}>
          <header className={styles.header}>
            <h2>{title}</h2>
            <button
              type="button"
              title={t("common.close")}
              aria-label={t("common.close")}
              onClick={close}
            >
              <Icon name="close" />
            </button>
          </header>
          <div
            key={section}
            role="tabpanel"
            aria-label={title}
            className={styles.content}
          >
            {panels[section]}
          </div>
        </section>
      </div>
    </div>
  );
}

function settleTheFieldInUse() {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
}
