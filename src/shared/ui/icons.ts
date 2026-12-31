/** Every icon of the interface, drawn with strokes on a 24 by 24 grid. */
export const ICON_PATHS = {
  arrowDown: "M12 5v14M6 13l6 6 6-6",
  arrowUp: "M12 19V5M6 11l6-6 6 6",
  bold: "M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z",
  bolt: "M13 3 5 13.5h6L11 21l8-10.5h-6z",
  bookmark: "M6 3h12v18l-6-5-6 5z",
  braces:
    "M9 4H8a2 2 0 0 0-2 2v4l-2 2 2 2v4a2 2 0 0 0 2 2h1M15 4h1a2 2 0 0 1 2 2v4l2 2-2 2v4a2 2 0 0 1-2 2h-1",
  branch:
    "M9 5.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM9 18.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM19 8.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM7 7.5v9M17 10.5a4 4 0 0 1-4 4H9a2 2 0 0 0-2 2",
  bug: "M12 8a4 4 0 0 1 4 4v3a4 4 0 0 1-8 0v-3a4 4 0 0 1 4-4zM9.5 8.5 8 5.5M14.5 8.5 16 5.5M8 13H4M20 13h-4M8.5 17l-3 2M15.5 17l3 2M12 12v7",
  calendar:
    "M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM4 10h16M8 3v4M16 3v4",
  check: "m5 12.5 4.5 4.5L19 7.5",
  checkbox:
    "M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2zM8 12.2l2.8 2.8 5.2-6",
  chevronDown: "m6 9 6 6 6-6",
  chevronLeft: "m15 6-6 6 6 6",
  chevronRight: "m9 6 6 6-6 6",
  clock: "M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0zM12 7.5V12l3 2",
  close: "m6 6 12 12M18 6 6 18",
  code: "m9 7-5 5 5 5M15 7l5 5-5 5",
  command: "m5 8 4 4-4 4M12 17h7",
  eject: "m12 5 7 8H5zM5 18h14",
  file: "M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM14 3v5h5",
  folder:
    "M5 5h4l2 3h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
  footnotes: "M4 8h8M4 13h16M4 18h16M17 4.5 19 3v6",
  graph:
    "M14.5 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM8.5 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM20.5 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM10.8 8.2 7.2 15.3M13.2 8.2l3.6 7.1M8.5 17.5h7",
  hash: "m9.5 4-2 16M16.5 4l-2 16M4.5 9h16M3.5 15h16",
  heading: "M6 5v14M18 5v14M6 12h12",
  help: "M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0zM9.8 9.8a2.3 2.3 0 1 1 3.3 2.1c-.7.3-1.1.8-1.1 1.6M12 16h.01",
  highlight: "m9 13 7-8.5 3.5 3L12.5 16zM9 13l-1.5 4.5 5-1.5M4 21h16",
  image:
    "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-14a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2zM11 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM21 16l-5-5-9 9",
  info: "M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0zM12 11.5V16M12 8h.01",
  italic: "M10 5h7M7 19h7M14 5l-4 14",
  keyboard:
    "M5 6h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-14a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM7 10h.01M10.3 10h.01M13.7 10h.01M17 10h.01M8 14h8",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1",
  linkIn: "M9 6l-5 5 5 5M4 11h10a6 6 0 0 1 6 6v1",
  linkOut: "m15 6 5 5-5 5M20 11H10a6 6 0 0 0-6 6v1",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  menu: "M4 7h16M4 12h16M4 17h16",
  microphone:
    "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  minus: "M5 12h14",
  newFolder:
    "M5 5h4l2 3h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM12 11v5M9.5 13.5h5",
  newNote:
    "M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM14 3v5h5M12 11.5v6M9 14.5h6",
  numberedList:
    "M10 6h10M10 12h10M10 18h10M4 4.6l1.5-.8v4.4M4 15.4c.2-1.2 2.6-1.2 2.6.3 0 1-2.6 2-2.6 3.3h2.7",
  outline: "M4 6h16M9 12h11M14 18h6",
  palette:
    "M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.3-.9-1.6-.9-2.7 0-.9.7-1.6 1.7-1.6h2.1a3.8 3.8 0 0 0 3.8-3.8c0-4.1-3.8-7.2-8.5-7.2zM7.5 12h.01M9.5 8h.01M14.5 8h.01",
  pencil: "m4 20 1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19zM14.5 6.5l3 3",
  pin: "M9 3h6l-1 6 4 4H6l4-4zM12 13v8",
  plus: "M12 5v14M5 12h14",
  properties: "M4 7h4M12 7h8M4 12h4M12 12h8M4 17h4M12 17h8",
  quote: "M10 13V7H5v6h5c0 2.5-1 3.5-3 4M19 13V7h-5v6h5c0 2.5-1 3.5-3 4",
  restore: "M4 4v5h5M4.6 9A8 8 0 1 1 4 13",
  search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zM15.2 15.2 20 20",
  settings:
    "M10.3 5.6L10.5 2.9L13.5 2.9L13.7 5.6L15.3 6.3L17.3 4.5L19.5 6.7L17.7 8.7L18.4 10.3L21.1 10.5L21.1 13.5L18.4 13.7L17.7 15.3L19.5 17.3L17.3 19.5L15.3 17.7L13.7 18.4L13.5 21.1L10.5 21.1L10.3 18.4L8.7 17.7L6.7 19.5L4.5 17.3L6.3 15.3L5.6 13.7L2.9 13.5L2.9 10.5L5.6 10.3L6.3 8.7L4.5 6.7L6.7 4.5L8.7 6.3zM14.6 12a2.6 2.6 0 1 1-5.2 0 2.6 2.6 0 0 1 5.2 0z",
  sidePanel:
    "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-14a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2zM15 4v16",
  spark: "m12 3 2 7 7 2-7 2-2 7-2-7-7-2 7-2z",
  stop: "M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z",
  strikethrough:
    "M4 12h16M16.5 7.8C16 6 14.3 5 12 5 9.4 5 7.5 6.2 7.5 8.2c0 .8.3 1.4.8 1.9M7.5 16c.4 1.9 2.2 3 4.5 3 2.7 0 4.6-1.3 4.6-3.4 0-.5-.1-.9-.3-1.3",
  table:
    "M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-14a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2zM3 10h18M3 14.5h18M10 10v9",
  tag: "M4 4h8l8 8-8 8-8-8zM9.5 8.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0z",
  template:
    "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2v-14a2 2 0 0 1 2-2zM9 8h6M9 12h6M9 16h3",
  text: "M5 7V5h14v2M12 5v14M9.5 19h5",
  trash:
    "M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3",
  warning: "M12 4 2.8 19.5h18.4zM12 10v4.5M12 17h.01",
};

export type IconName = keyof typeof ICON_PATHS;

/** A small icon for the HTML that React does not draw: rendered Markdown and the editor. */
export function iconMarkup(name: IconName): string {
  return `<svg class="icon" data-size="small" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON_PATHS[name]}"/></svg>`;
}

/** An icon as a CSS mask, for the buttons a library draws itself. */
export function iconMask(name: IconName): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON_PATHS[name]}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") center / contain no-repeat`;
}
