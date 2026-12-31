import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ContextMenu } from "../../shared/ui/ContextMenu";
import { Icon } from "../../shared/ui/Icon";
import type { IconName } from "../../shared/ui/icons";
import { canRecord } from "../recorder/recording";
import { useRecorder } from "../recorder/recorderStore";
import {
  useEditorCommands,
  type EditorCommand,
} from "../store/editorCommandStore";
import {
  HEADING_FORMATS,
  INLINE_FORMATS,
  LIST_FORMATS,
  QUOTE_FORMAT,
} from "./formatActions";
import styles from "./FormatToolbar.module.css";
import { INSERT_TABLE } from "./tableActions";

type Action = { command: EditorCommand; label: string; icon: IconName };

const TASK: Action = {
  command: "task",
  label: "editor.toggleTask",
  icon: "checkbox",
};

const INSERTIONS: Action[] = [
  { ...INSERT_TABLE, icon: "table" },
  { command: "attachment", label: "images.attach", icon: "image" },
  { command: "template", label: "templates.insert", icon: "template" },
];

export function FormatToolbar() {
  const { t } = useTranslation();
  const [headings, setHeadings] = useState<{ x: number; y: number } | null>(
    null,
  );
  const button = ({ command, label, icon }: Action) => (
    <ToolbarButton
      key={command}
      label={t(label)}
      icon={icon}
      onPress={() => request(command)}
    />
  );
  return (
    <div
      role="toolbar"
      aria-label={t("editor.format.toolbar")}
      className={styles.toolbar}
      onMouseDown={(event) => event.preventDefault()}
    >
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={headings !== null}
        aria-label={t("editor.format.headings")}
        title={t("editor.format.headings")}
        onClick={(event) => {
          const { left, bottom } = event.currentTarget.getBoundingClientRect();
          setHeadings({ x: left, y: bottom });
        }}
      >
        <Icon name="heading" />
        <Icon name="chevronDown" small />
      </button>
      <span className={styles.divider} />
      {INLINE_FORMATS.map(button)}
      <span className={styles.divider} />
      {[...LIST_FORMATS, TASK, QUOTE_FORMAT].map(button)}
      <span className={styles.divider} />
      {INSERTIONS.map(button)}
      {canRecord() && <RecordButton />}
      {headings && (
        <ContextMenu
          {...headings}
          onClose={() => setHeadings(null)}
          items={HEADING_FORMATS.map(({ command, label }) => ({
            label: t(label),
            action: () => request(command),
          }))}
        />
      )}
    </div>
  );
}

function RecordButton() {
  const { t } = useTranslation();
  const recording = useRecorder((state) => state.recording);
  return (
    <ToolbarButton
      label={recording ? t("recorder.stop") : t("recorder.start")}
      icon={recording ? "stop" : "microphone"}
      pressed={recording}
      onPress={() => request("record")}
    />
  );
}

function ToolbarButton({
  label,
  icon,
  pressed,
  onPress,
}: {
  label: string;
  icon: IconName;
  pressed?: boolean;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onPress}
    >
      <Icon name={icon} />
    </button>
  );
}

function request(command: EditorCommand) {
  useEditorCommands.getState().request(command);
}
