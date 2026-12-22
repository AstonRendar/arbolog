const FALLBACK = "notes";
const MAX_LENGTH = 100;

export function suggestedRepositoryName(vault: string): string {
  const name = vault
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/(\.git)+$/i, "")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, MAX_LENGTH);
  return name === "" ? FALLBACK : name;
}
