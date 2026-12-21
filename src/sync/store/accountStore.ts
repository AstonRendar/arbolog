import { create } from "zustand";
import type { CredentialKindView } from "../../shared/bindings/CredentialKindView";
import type { SignInView } from "../../shared/bindings/SignInView";
import { useNotifications } from "../../shared/ui/notificationStore";
import { syncGateway } from "../gateway/syncGateway";

type AccountState = {
  kind: CredentialKindView | null;
  signIn: SignInView | null;
  load: () => Promise<void>;
  startSignIn: () => Promise<void>;
  cancelSignIn: () => void;
  signOut: () => Promise<void>;
};

let timer: ReturnType<typeof setTimeout> | null = null;

export const useAccount = create<AccountState>((set, get) => {
  const stopPolling = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const pollIn = (seconds: number) => {
    stopPolling();
    timer = setTimeout(() => void poll(seconds), seconds * 1000);
  };

  const poll = async (seconds: number) => {
    timer = null;
    if (get().signIn === null) {
      return;
    }
    try {
      const progress = await syncGateway.pollSignIn();
      if (get().signIn === null) {
        return;
      }
      if (progress.status === "signedIn") {
        set({ signIn: null, kind: "github_session" });
      } else {
        pollIn(
          progress.status === "slowDown" ? progress.intervalSeconds : seconds,
        );
      }
    } catch (error) {
      set({ signIn: null });
      useNotifications.getState().report(error);
    }
  };

  return {
    kind: null,
    signIn: null,
    load: async () => set({ kind: await syncGateway.credentialKind() }),
    startSignIn: async () => {
      const signIn = await syncGateway.startSignIn();
      set({ signIn });
      pollIn(signIn.intervalSeconds);
    },
    cancelSignIn: () => {
      stopPolling();
      set({ signIn: null });
    },
    signOut: async () => {
      stopPolling();
      await syncGateway.signOut();
      set({ kind: "none", signIn: null });
    },
  };
});
