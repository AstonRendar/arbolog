import { ICON_PATHS, type IconName } from "./icons";

/** The regular size is for buttons on their own; `small`, for icons beside text. */
export function Icon({
  name,
  small = false,
  filled = false,
}: {
  name: IconName;
  small?: boolean;
  filled?: boolean;
}) {
  return (
    <svg
      className="icon"
      data-size={small ? "small" : undefined}
      data-filled={filled || undefined}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
