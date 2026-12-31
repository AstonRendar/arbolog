import { useEffect } from "react";
import { backButtonGateway } from "../shared/gateway/backButtonGateway";
import { useDismissals } from "../shared/ui/dismissals";

/** Makes Android's back button close what is open; with nothing open, the system leaves the app. */
export function useBackButton() {
  const somethingOpen = useDismissals((state) => state.open.length > 0);
  useEffect(
    () =>
      somethingOpen
        ? backButtonGateway.listen(useDismissals.getState().dismissLast)
        : undefined,
    [somethingOpen],
  );
}
