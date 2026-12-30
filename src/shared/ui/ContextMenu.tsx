import { useEffect, useLayoutEffect, useRef, useState } from "react";
import styles from "./ContextMenu.module.css";
import { Icon } from "./Icon";

export type MenuItem =
  | "separator"
  | { label: string; action: () => void }
  | { label: string; items: MenuItem[] };

type ContextMenuProps = {
  x: number;
  y: number;
  items: MenuItem[];
  onClose: () => void;
};

const WINDOW_MARGIN_PX = 8;

export function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
  const menu = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);
  useLayoutEffect(() => {
    if (menu.current) {
      const { right, bottom } = overflowOf(menu.current);
      menu.current.style.translate = `${-right}px ${-bottom}px`;
    }
  }, [x, y]);
  return (
    <div className={styles.overlay} onClick={onClose} onContextMenu={onClose}>
      <ul
        ref={menu}
        role="menu"
        className={styles.menu}
        style={{ left: x, top: y }}
      >
        <MenuItems items={items} onClose={onClose} />
      </ul>
    </div>
  );
}

function MenuItems({
  items,
  onClose,
}: {
  items: MenuItem[];
  onClose: () => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  return items.map((item, index) => {
    if (item === "separator") {
      return <li key={index} role="separator" className={styles.separator} />;
    }
    const submenu = "items" in item ? item.items : null;
    return (
      <li
        key={item.label}
        role="none"
        onPointerEnter={() => setOpen(submenu && item.label)}
      >
        <button
          type="button"
          role="menuitem"
          aria-haspopup={submenu ? "menu" : undefined}
          aria-expanded={submenu ? open === item.label : undefined}
          onClick={(event) => {
            event.stopPropagation();
            if ("items" in item) {
              setOpen(item.label);
              return;
            }
            onClose();
            item.action();
          }}
        >
          {item.label}
          {submenu && <Icon name="chevronRight" small />}
        </button>
        {submenu && open === item.label && (
          <Submenu label={item.label} items={submenu} onClose={onClose} />
        )}
      </li>
    );
  });
}

function Submenu({
  label,
  items,
  onClose,
}: {
  label: string;
  items: MenuItem[];
  onClose: () => void;
}) {
  const menu = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    if (menu.current) {
      const { right, bottom } = overflowOf(menu.current);
      menu.current.dataset.side = right > 0 ? "left" : "right";
      menu.current.style.translate = `0 ${-bottom}px`;
    }
  }, []);
  return (
    <ul ref={menu} role="menu" aria-label={label} className={styles.submenu}>
      <MenuItems items={items} onClose={onClose} />
    </ul>
  );
}

/** How far a menu goes out of the window, without what it was moved before. */
function overflowOf(menu: HTMLElement): { right: number; bottom: number } {
  menu.style.translate = "none";
  const { right, bottom } = menu.getBoundingClientRect();
  return {
    right: Math.max(0, right + WINDOW_MARGIN_PX - window.innerWidth),
    bottom: Math.max(0, bottom + WINDOW_MARGIN_PX - window.innerHeight),
  };
}
