import type { Diagnosis } from "./diagnosis";

const NEW_ISSUE_URL = "https://github.com/AstonRendar/arbolog/issues/new";

export type Installation = { version: string; system: string };

/** The address of a GitHub issue already filled in, for the user to review and send. */
export function issueUrl(
  diagnosis: Diagnosis,
  installation: Installation | null,
): string {
  const place = diagnosis.operation ? ` in \`${diagnosis.operation}\`` : "";
  const query = new URLSearchParams({
    title: `Error \`${diagnosis.code}\`${place}`,
    body: bodyOf(diagnosis, installation),
  });
  return `${NEW_ISSUE_URL}?${query}`;
}

function bodyOf(
  diagnosis: Diagnosis,
  installation: Installation | null,
): string {
  return [
    "**What were you doing?**",
    "",
    "",
    "",
    "**Details**",
    "",
    `- Arbolog: ${installation?.version ?? "unknown"}`,
    `- System: ${installation?.system ?? "unknown"}`,
    `- Error: \`${diagnosis.code}\``,
    `- Operation: ${diagnosis.operation ? `\`${diagnosis.operation}\`` : "unknown"}`,
    ...diagnosis.clues.map((clue) => `- \`${clue}\``),
    "",
    "Arbolog does not add notes, names or folders to this report.",
  ].join("\n");
}
