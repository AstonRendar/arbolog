import { create } from "zustand";
import type { PreferencesView } from "../../shared/bindings/PreferencesView";
import {
  preferencesGateway,
  type PreferencesUpdate,
} from "../gateway/preferencesGateway";

type PreferencesState = {
  preferences: PreferencesView | null;
  load: () => Promise<void>;
  change: (changes: Partial<PreferencesUpdate>) => Promise<void>;
  forgetVault: (path: string) => Promise<void>;
  rememberCommand: (id: string) => Promise<void>;
};

export const usePreferences = create<PreferencesState>((set, get) => ({
  preferences: null,
  load: async () => set({ preferences: await preferencesGateway.get() }),
  change: async (changes) => {
    const { preferences } = get();
    if (preferences === null) {
      return;
    }
    const { locale, theme, autoSyncMinutes, syncMode } = preferences;
    set({
      preferences: await preferencesGateway.update({
        locale,
        theme,
        autoSyncMinutes,
        syncMode,
        ...changes,
      }),
    });
  },
  forgetVault: async (path) =>
    set({ preferences: await preferencesGateway.forgetVault(path) }),
  rememberCommand: async (id) =>
    set({ preferences: await preferencesGateway.rememberCommand(id) }),
}));
