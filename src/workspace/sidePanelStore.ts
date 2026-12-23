import { create } from "zustand";
import { isBase } from "../notes/bases/isBase";
import { isImage } from "../notes/images/imageFiles";

type SidePanelState = {
  /** Whether it covers the note, where there is no room for both. */
  open: boolean;
  show: () => void;
  hide: () => void;
};

export const useSidePanel = create<SidePanelState>((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));

export function hasSidePanel(path: string | null): path is string {
  return path !== null && !isBase(path) && !isImage(path);
}
