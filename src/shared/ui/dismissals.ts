import { useEffect, useEffectEvent } from "react";
import { create } from "zustand";

type Dismissible = { dismiss: () => void };

type DismissalsState = {
  /** What is open over the note, the last thing opened at the end. */
  open: Dismissible[];
  /** Adds something open and returns how to take it off once it is closed. */
  add: (dismiss: () => void) => () => void;
  dismissLast: () => void;
};

export const useDismissals = create<DismissalsState>((set, get) => ({
  open: [],
  add: (dismiss) => {
    const added = { dismiss };
    set(({ open }) => ({ open: [...open, added] }));
    window.addEventListener("keydown", dismissOnEscape);
    return () => {
      set(({ open }) => ({ open: open.filter((other) => other !== added) }));
      if (get().open.length === 0) {
        window.removeEventListener("keydown", dismissOnEscape);
      }
    };
  },
  dismissLast: () => get().open.at(-1)?.dismiss(),
}));

/** While `open`, `Escape` and Android's back button call `dismiss`, unless something opened later. */
export function useDismissible(dismiss: () => void, open = true) {
  const dismissNow = useEffectEvent(dismiss);
  useEffect(
    () => (open ? useDismissals.getState().add(() => dismissNow()) : undefined),
    [open],
  );
}

function dismissOnEscape(event: KeyboardEvent) {
  if (event.key === "Escape" && !event.defaultPrevented) {
    useDismissals.getState().dismissLast();
  }
}
