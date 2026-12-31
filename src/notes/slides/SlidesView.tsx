import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { Preview } from "../editor/Preview";
import { slidesOf } from "./slides";
import styles from "./SlidesView.module.css";
import { useDismissible } from "../../shared/ui/dismissals";
import { Icon } from "../../shared/ui/Icon";

type SlidesViewProps = {
  path: string;
  source: string;
  onClose: () => void;
};

const NEXT = new Set(["ArrowRight", "ArrowDown", "PageDown", " "]);
const PREVIOUS = new Set(["ArrowLeft", "ArrowUp", "PageUp"]);

export function SlidesView({ path, source, onClose }: SlidesViewProps) {
  const { t } = useTranslation();
  useDismissible(onClose);
  const slides = useMemo(() => slidesOf(source), [source]);
  const [index, setIndex] = useState(0);
  const last = Math.max(slides.length - 1, 0);
  const move = (step: number) =>
    setIndex((current) => Math.min(Math.max(current + step, 0), last));

  const view = useRef<HTMLDivElement>(null);

  useEffect(() => view.current?.focus(), []);

  const onKey = (event: KeyboardEvent) => {
    if (NEXT.has(event.key)) {
      event.preventDefault();
      move(1);
    } else if (PREVIOUS.has(event.key)) {
      event.preventDefault();
      move(-1);
    }
  };

  return createPortal(
    <div
      ref={view}
      tabIndex={-1}
      onKeyDown={onKey}
      className={styles.slides}
      role="dialog"
      aria-modal="true"
      aria-label={t("slides.title")}
    >
      <div className={styles.slide}>
        <Preview
          key={index}
          path={path}
          source={slides[index] ?? ""}
          onFollow={() => {}}
        />
      </div>
      <nav className={styles.controls}>
        <button
          type="button"
          aria-label={t("slides.previous")}
          disabled={index === 0}
          onClick={() => move(-1)}
        >
          <Icon name="chevronLeft" />
        </button>
        <span>
          {index + 1} / {slides.length}
        </span>
        <button
          type="button"
          aria-label={t("slides.next")}
          disabled={index === last}
          onClick={() => move(1)}
        >
          <Icon name="chevronRight" />
        </button>
        <button type="button" aria-label={t("common.close")} onClick={onClose}>
          <Icon name="close" />
        </button>
      </nav>
    </div>,
    document.body,
  );
}
