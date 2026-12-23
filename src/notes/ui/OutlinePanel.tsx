import { useEffect, useRef, useState, type DragEvent } from "react";
import { Icon } from "../../shared/ui/Icon";
import { ContextMenu } from "../../shared/ui/ContextMenu";
import { reportingErrors } from "../../shared/ui/notificationStore";
import { useTranslation } from "react-i18next";
import {
  bodyOf,
  headingAt,
  headingsOf,
  moveSection,
  outlineRows,
} from "../editor/outline";
import { useBookmarks } from "../store/bookmarkStore";
import { useEditor } from "../store/editorStore";
import { useReveal } from "../store/revealStore";
import styles from "./SidePanel.module.css";

type Menu = { x: number; y: number; heading: string };
type Drop = { index: number; place: "before" | "after" };
type Folded = { path: string | null; headings: ReadonlySet<number> };

function placeOf(event: DragEvent<HTMLElement>): Drop["place"] {
  const box = event.currentTarget.getBoundingClientRect();
  return event.clientY < box.top + box.height / 2 ? "before" : "after";
}

export function OutlinePanel() {
  const { t } = useTranslation();
  const draft = useEditor((state) => state.draft);
  const path = useEditor((state) => state.path);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [dragged, setDragged] = useState<number | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);
  const viewedLine = useEditor((state) => state.viewedLine);
  const [folded, setFolded] = useState<Folded>({ path, headings: new Set() });
  const current = useRef<HTMLButtonElement>(null);
  const headings = headingsOf(bodyOf(draft));
  const foldedHere = folded.path === path ? folded.headings : new Set<number>();
  const rows = outlineRows(headings, foldedHere);
  const viewed = headingAt(headings, viewedLine);
  const marked = rows.filter((row) => row.index <= viewed).at(-1)?.index;
  useEffect(() => {
    current.current?.scrollIntoView({ block: "nearest" });
  }, [marked]);
  if (headings.length === 0) {
    return <p className={styles.empty}>{t("outline.empty")}</p>;
  }
  const top = Math.min(...headings.map((heading) => heading.level));
  const toggle = (index: number) => {
    const next = new Set(foldedHere);
    if (!next.delete(index)) {
      next.add(index);
    }
    setFolded({ path, headings: next });
  };
  return (
    <>
      <ul className={styles.list}>
        {rows.map(({ index, foldable }) => {
          const heading = headings[index];
          if (!heading) {
            return null;
          }
          const open = !foldedHere.has(index);
          return (
            <li
              key={`${heading.line}-${heading.text}`}
              className={styles.outlineRow}
              style={{
                paddingInlineStart: `${(heading.level - top) * 14}px`,
              }}
            >
              {foldable ? (
                <button
                  type="button"
                  className={styles.toggle}
                  aria-expanded={open}
                  aria-label={t(open ? "outline.fold" : "outline.unfold", {
                    heading: heading.text,
                  })}
                  onClick={() => toggle(index)}
                >
                  <Icon name={open ? "chevronDown" : "chevronRight"} small />
                </button>
              ) : (
                <span className={styles.toggle} />
              )}
              <button
                type="button"
                draggable
                ref={index === marked ? current : undefined}
                aria-current={index === marked ? "location" : undefined}
                className={[
                  styles.outlineItem,
                  drop?.index === index ? styles[drop.place] : "",
                ].join(" ")}
                onDragStart={() => setDragged(index)}
                onDragEnd={() => {
                  setDragged(null);
                  setDrop(null);
                }}
                onDragOver={(event) => {
                  if (dragged === null) {
                    return;
                  }
                  event.preventDefault();
                  setDrop({ index, place: placeOf(event) });
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragged !== null) {
                    const { edit } = useEditor.getState();
                    edit(moveSection(draft, dragged, index, placeOf(event)));
                  }
                  setDragged(null);
                  setDrop(null);
                }}
                onClick={() => useReveal.getState().reveal(heading.line, index)}
                onContextMenu={(event) => {
                  event.preventDefault();
                  setMenu({
                    x: event.clientX,
                    y: event.clientY,
                    heading: heading.text,
                  });
                }}
              >
                {heading.text}
              </button>
            </li>
          );
        })}
      </ul>
      {menu && path && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={[
            {
              label: t("bookmarks.addHeading"),
              action: () =>
                void reportingErrors(() =>
                  useBookmarks.getState().add({
                    kind: "file",
                    target: path,
                    subpath: `#${menu.heading}`,
                  }),
                ),
            },
          ]}
        />
      )}
    </>
  );
}
