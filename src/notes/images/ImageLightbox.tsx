import { useTranslation } from "react-i18next";
import { useDismissible } from "../../shared/ui/dismissals";
import styles from "./ImageLightbox.module.css";

export function ImageLightbox({
  src,
  alt,
  onClose,
}: {
  src: string;
  alt: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  useDismissible(onClose);
  return (
    <div
      role="dialog"
      aria-label={alt || t("images.viewer")}
      className={styles.lightbox}
      onClick={onClose}
    >
      <img src={src} alt={alt} />
    </div>
  );
}
