import { isErrorView } from "../gateway/call";
import { operationOf } from "../gateway/operations";

/** What is safe to tell about an error: never a message, which may quote notes or paths. */
export type Diagnosis = {
  code: string;
  operation: string | null;
  clues: string[];
};

const MAX_FRAMES = 8;
const SAFE_CLUES = [/\bos error \d+/, /\bstatus code: \d{3}\b/];
const PLACE = /([\w.-]+\.[cm]?[jt]sx?)(?:\?[^:\s]*)?:(\d+):(\d+)\)?$/;
const CALLER = /^(?:([\w$.]+)@|\s*at (?:async )?([\w$.]+) \()/;

export function diagnose(error: unknown): Diagnosis {
  if (isErrorView(error)) {
    return {
      code: error.code,
      operation: operationOf(error),
      clues: cluesIn(error.params.detail ?? ""),
    };
  }
  if (error instanceof Error) {
    return {
      code: error.name,
      operation: null,
      clues: framesOf(error.stack ?? ""),
    };
  }
  return { code: "unexpected", operation: null, clues: [] };
}

function cluesIn(detail: string): string[] {
  return SAFE_CLUES.flatMap((clue) => detail.match(clue)?.[0] ?? []);
}

function framesOf(stack: string): string[] {
  return stack
    .split("\n")
    .flatMap((line) => {
      const place = PLACE.exec(line);
      if (place === null) {
        return [];
      }
      const caller = CALLER.exec(line);
      const name = caller?.[1] ?? caller?.[2] ?? "anonymous";
      return [`${name} ${place[1]}:${place[2]}:${place[3]}`];
    })
    .slice(0, MAX_FRAMES);
}
