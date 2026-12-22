const operations = new WeakMap<object, string>();

/** Remembers which command of the core an error came from. */
export function rememberOperation(error: object, command: string): void {
  operations.set(error, command);
}

export function operationOf(error: object): string | null {
  return operations.get(error) ?? null;
}
