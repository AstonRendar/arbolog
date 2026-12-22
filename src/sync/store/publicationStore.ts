import { create } from "zustand";

type PublicationState = {
  open: boolean;
  show: () => void;
  hide: () => void;
};

export const usePublication = create<PublicationState>((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));
