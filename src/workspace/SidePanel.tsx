import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { LocalGraphPanel } from "../notes/graph/LocalGraphPanel";
import { PropertiesView } from "../notes/properties/PropertiesView";
import { useReveal } from "../notes/store/revealStore";
import { useSearch } from "../notes/store/searchStore";
import { BookmarksPanel } from "../notes/ui/BookmarksPanel";
import { BacklinksPanel } from "../notes/ui/BacklinksPanel";
import { FootnotesPanel } from "../notes/ui/FootnotesPanel";
import { OutgoingLinksPanel } from "../notes/ui/OutgoingLinksPanel";
import { OutlinePanel } from "../notes/ui/OutlinePanel";
import { TagsPanel } from "../notes/ui/TagsPanel";
import { useDismissible } from "../shared/ui/dismissals";
import { Icon } from "../shared/ui/Icon";
import type { IconName } from "../shared/ui/icons";
import { useMediaQuery } from "../shared/ui/useMediaQuery";
import { HistoryPanel } from "../sync/ui/HistoryPanel";
import styles from "./SidePanel.module.css";
import { useSidePanel } from "./sidePanelStore";

type Tab =
  | "properties"
  | "backlinks"
  | "outgoing"
  | "graph"
  | "outline"
  | "footnotes"
  | "tags"
  | "bookmarks"
  | "history";

const TABS: Array<{ tab: Tab; icon: IconName }> = [
  { tab: "properties", icon: "properties" },
  { tab: "backlinks", icon: "linkIn" },
  { tab: "outgoing", icon: "linkOut" },
  { tab: "graph", icon: "graph" },
  { tab: "outline", icon: "outline" },
  { tab: "footnotes", icon: "footnotes" },
  { tab: "tags", icon: "hash" },
  { tab: "bookmarks", icon: "bookmark" },
  { tab: "history", icon: "clock" },
];

/** As in the style sheet. */
const COVERS_THE_NOTE = "(max-width: 900px)";
const TAB_KEY = "arbolog:side-panel-tab";

function rememberedTab(): Tab {
  const stored = localStorage.getItem(TAB_KEY);
  return TABS.find(({ tab }) => tab === stored)?.tab ?? "properties";
}

export function SidePanel({ path }: { path: string }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>(rememberedTab);
  const { open, hide } = useSidePanel();
  const covering = useMediaQuery(COVERS_THE_NOTE);
  useDismissible(hide, open && covering);

  useEffect(() => hide, [path, hide]);
  useEffect(() => useReveal.subscribe(hide), [hide]);
  useEffect(() => useSearch.subscribe(hide), [hide]);

  const labels: Record<Tab, string> = {
    backlinks: t("navigation.backlinks"),
    outgoing: t("outgoing.title"),
    graph: t("graph.local"),
    outline: t("outline.title"),
    footnotes: t("footnotes.title"),
    tags: t("tags.title"),
    bookmarks: t("bookmarks.title"),
    properties: t("properties.title"),
    history: t("history.title"),
  };
  const panels: Record<Tab, ReactNode> = {
    backlinks: <BacklinksPanel path={path} />,
    outgoing: <OutgoingLinksPanel />,
    graph: <LocalGraphPanel path={path} />,
    outline: <OutlinePanel />,
    footnotes: <FootnotesPanel />,
    tags: <TagsPanel />,
    bookmarks: <BookmarksPanel />,
    properties: <PropertiesView path={path} />,
    history: <HistoryPanel path={path} />,
  };
  return (
    <>
      {open && (
        <div
          className={styles.backdrop}
          data-testid="side-panel-backdrop"
          onClick={hide}
        />
      )}
      <aside className={styles.panel} data-open={open}>
        <div role="tablist" className={styles.tabs}>
          {TABS.map(({ tab: option, icon }) => (
            <button
              key={option}
              type="button"
              role="tab"
              aria-label={labels[option]}
              title={labels[option]}
              aria-selected={tab === option}
              onClick={() => {
                setTab(option);
                localStorage.setItem(TAB_KEY, option);
              }}
            >
              <Icon name={icon} />
            </button>
          ))}
        </div>
        <h2 className={styles.title}>{labels[tab]}</h2>
        <div
          role="tabpanel"
          aria-label={labels[tab]}
          className={styles.content}
        >
          {panels[tab]}
        </div>
      </aside>
    </>
  );
}
