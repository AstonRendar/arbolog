import { useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { useHotkeys } from "../../notes/store/hotkeyStore";
import { fuzzyMatch } from "../../notes/ui/fuzzyMatch";
import type { HotkeyView } from "../../shared/bindings/HotkeyView";
import { COMMAND_MODIFIERS, hotkeyLabel } from "../../shared/ui/hotkeyLabel";
import { Icon } from "../../shared/ui/Icon";
import { reportingErrors } from "../../shared/ui/notificationStore";
import { COMMAND_GROUPS, type Command } from "../commands";
import {
  formatHotkey,
  hotkeyOf,
  hotkeysOf,
  runsCommands,
  sameHotkey,
  type CustomHotkeys,
} from "../hotkeys";
import styles from "./HotkeySettings.module.css";

type Recording = {
  command: string;
  replaced: HotkeyView | null;
  refused: boolean;
};

export function HotkeySettings({ commands }: { commands: Command[] }) {
  const { t } = useTranslation();
  const custom = useHotkeys((state) => state.custom);
  const [query, setQuery] = useState("");
  const [recording, setRecording] = useState<Recording | null>(null);
  const recorder = useRef<HTMLDivElement>(null);

  const start = (command: Command, replaced: HotkeyView | null) => {
    setRecording({ command: command.id, replaced, refused: false });
    recorder.current?.focus();
  };

  const change = (command: string, hotkeys: HotkeyView[] | null) =>
    void reportingErrors(() => useHotkeys.getState().change(command, hotkeys));

  const record = (event: KeyboardEvent) => {
    const command = commands.find(({ id }) => id === recording?.command);
    if (recording === null || !command) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Escape") {
      setRecording(null);
      return;
    }
    const pressed = hotkeyOf(event.nativeEvent);
    if (pressed === null) {
      return;
    }
    if (!runsCommands(pressed)) {
      setRecording({ ...recording, refused: true });
      return;
    }
    setRecording(null);
    change(
      command.id,
      withHotkey(hotkeysOf(command, custom), pressed, recording.replaced),
    );
  };

  const matching = commands.filter(
    ({ label }) => query.trim() === "" || fuzzyMatch(query, t(label)),
  );

  return (
    <div
      ref={recorder}
      tabIndex={-1}
      className={styles.hotkeys}
      onKeyDown={record}
      onBlur={(event) =>
        event.target === event.currentTarget && setRecording(null)
      }
    >
      <input
        type="search"
        aria-label={t("hotkeys.filter")}
        placeholder={t("hotkeys.filter")}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {COMMAND_GROUPS.map((group) => {
        const members = matching.filter((command) => command.group === group);
        const name = t(`hotkeys.group.${group}`);
        return (
          members.length > 0 && (
            <section key={group} aria-label={name}>
              <h3 className={styles.group}>{name}</h3>
              <ul className={styles.commands}>
                {members.map((command) => (
                  <CommandHotkeys
                    key={command.id}
                    command={command}
                    commands={commands}
                    custom={custom}
                    recording={
                      recording?.command === command.id ? recording : null
                    }
                    onRecord={(replaced) => start(command, replaced)}
                    onChange={(hotkeys) => change(command.id, hotkeys)}
                  />
                ))}
              </ul>
            </section>
          )
        );
      })}
    </div>
  );
}

function CommandHotkeys({
  command,
  commands,
  custom,
  recording,
  onRecord,
  onChange,
}: {
  command: Command;
  commands: Command[];
  custom: CustomHotkeys;
  recording: Recording | null;
  onRecord: (replaced: HotkeyView | null) => void;
  onChange: (hotkeys: HotkeyView[] | null) => void;
}) {
  const { t, i18n } = useTranslation();
  const name = t(command.label);
  const hotkeys = hotkeysOf(command, custom);
  const adding = recording !== null && recording.replaced === null;
  const needsModifier = () =>
    t("hotkeys.needsModifier", {
      keys: new Intl.ListFormat(i18n.language, { type: "disjunction" }).format(
        COMMAND_MODIFIERS,
      ),
    });

  const prompt = recording && (
    <span className={styles.recording} aria-live="polite">
      {recording.refused ? needsModifier() : t("hotkeys.press")}
    </span>
  );

  const problemOf = (hotkey: HotkeyView) => {
    if (!runsCommands(hotkey)) {
      return needsModifier();
    }
    const other = commands.find(
      (option) =>
        option.id !== command.id &&
        hotkeysOf(option, custom).some((taken) => sameHotkey(taken, hotkey)),
    );
    return other && t("hotkeys.conflict", { command: t(other.label) });
  };

  return (
    <li>
      <span className={styles.name}>{name}</span>
      <span className={styles.keys}>
        {hotkeys.map((hotkey) => {
          const spec = formatHotkey(hotkey);
          const label = hotkeyLabel(spec);
          if (recording?.replaced && sameHotkey(recording.replaced, hotkey)) {
            return <span key={spec}>{prompt}</span>;
          }
          const problem = problemOf(hotkey);
          return (
            <span
              key={spec}
              className={styles.key}
              data-conflict={problem !== undefined}
              title={problem}
            >
              <button
                type="button"
                aria-label={t("hotkeys.change", {
                  hotkey: label,
                  command: name,
                })}
                onClick={() => onRecord(hotkey)}
              >
                {label}
              </button>
              <button
                type="button"
                aria-label={t("hotkeys.remove", { hotkey: label })}
                onClick={() =>
                  onChange(hotkeys.filter((other) => other !== hotkey))
                }
              >
                <Icon name="close" small />
              </button>
            </span>
          );
        })}
        {adding && prompt}
        {hotkeys.length === 0 && !adding && (
          <button
            type="button"
            className={styles.blank}
            aria-label={t("hotkeys.set", { command: name })}
            onClick={() => onRecord(null)}
          >
            {t("hotkeys.blank")}
          </button>
        )}
      </span>
      {command.id in custom && (
        <button
          type="button"
          aria-label={t("hotkeys.restore", { command: name })}
          title={t("hotkeys.restore", { command: name })}
          onClick={() => onChange(null)}
        >
          <Icon name="restore" />
        </button>
      )}
      {hotkeys.length > 0 && (
        <button
          type="button"
          aria-label={t("hotkeys.add", { command: name })}
          title={t("hotkeys.add", { command: name })}
          onClick={() => onRecord(null)}
        >
          <Icon name="plus" />
        </button>
      )}
    </li>
  );
}

function withHotkey(
  hotkeys: HotkeyView[],
  pressed: HotkeyView,
  replaced: HotkeyView | null,
): HotkeyView[] {
  if (hotkeys.some((hotkey) => sameHotkey(hotkey, pressed))) {
    return hotkeys;
  }
  return replaced === null
    ? [...hotkeys, pressed]
    : hotkeys.map((hotkey) =>
        sameHotkey(hotkey, replaced) ? pressed : hotkey,
      );
}
