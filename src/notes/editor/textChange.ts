export type TextChange = { from: number; to: number; insert: string };

export function changeBetween(before: string, after: string): TextChange {
  const shortest = Math.min(before.length, after.length);
  let from = 0;
  while (from < shortest && before[from] === after[from]) {
    from += 1;
  }
  let kept = 0;
  while (
    kept < shortest - from &&
    before[before.length - 1 - kept] === after[after.length - 1 - kept]
  ) {
    kept += 1;
  }
  return {
    from,
    to: before.length - kept,
    insert: after.slice(from, after.length - kept),
  };
}
