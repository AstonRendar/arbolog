import { vi } from "vitest";

/** Answers `max-width` media queries as a screen of that width does. */
export function givenAScreenOf(width: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const limit = /max-width: (\d+)px/.exec(query)?.[1];
    return {
      matches: limit !== undefined && width <= Number(limit),
      addEventListener: () => {},
      removeEventListener: () => {},
    };
  });
}
