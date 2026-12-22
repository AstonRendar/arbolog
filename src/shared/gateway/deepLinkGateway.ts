import { getCurrent, onOpenUrl } from "@tauri-apps/plugin-deep-link";

/** Links of the app's own scheme (`arbolog://`) the system asked the app to open. */
export const deepLinkGateway = {
  received: async (): Promise<string[]> => (await getCurrent()) ?? [],
  listen: (handler: (urls: string[]) => void): Promise<() => void> =>
    onOpenUrl(handler),
};
