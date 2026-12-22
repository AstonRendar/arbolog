import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { DialogFrame } from "../../shared/ui/Dialog";
import dialogStyles from "../../shared/ui/Dialog.module.css";
import { reportingErrors } from "../../shared/ui/notificationStore";
import { useSync } from "../store/syncStore";

/** Asks what has been done, to name the version that is about to be uploaded. */
export function VersionDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [words, setWords] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onClose();
    void reportingErrors(() => useSync.getState().synchronize(words.trim()));
  };
  return (
    <DialogFrame title={t("sync.version.question")} onCancel={onClose}>
      <form className={dialogStyles.body} onSubmit={submit}>
        <input
          autoFocus
          aria-label={t("sync.version.question")}
          placeholder={t("sync.version.placeholder")}
          value={words}
          onChange={(event) => setWords(event.target.value)}
        />
        <div className={dialogStyles.actions}>
          <button type="button" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button type="submit" className={dialogStyles.primary}>
            {t("sync.version.upload")}
          </button>
        </div>
      </form>
    </DialogFrame>
  );
}
