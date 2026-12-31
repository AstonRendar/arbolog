declare global {
  interface Window {
    /** Added by `MainActivity`, only on Android. */
    ArbologBackButton?: { listen: (listening: boolean) => void };
  }
}

const PRESSED = "arbolog:back";

/** Android's back button or gesture. While nobody listens, the system leaves the app. */
export const backButtonGateway = {
  listen: (handler: () => void): (() => void) => {
    const answer = (event: Event) => {
      event.preventDefault();
      handler();
    };
    window.addEventListener(PRESSED, answer);
    window.ArbologBackButton?.listen(true);
    return () => {
      window.removeEventListener(PRESSED, answer);
      window.ArbologBackButton?.listen(false);
    };
  },
};
