const KEY_PREFIX = "dama_official_join_code:";

export function rememberOfficialJoinCode(tournamentId: string, code: string) {
  const id = tournamentId.trim();
  const join = code.trim().toUpperCase();
  if (!id || !join || typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(KEY_PREFIX + id, join);
  } catch {
    // Private mode can block sessionStorage; lobby still works after enroll.
  }
}

export function officialJoinCodeFor(tournamentId: string | null | undefined): string {
  const id = (tournamentId || "").trim();
  if (!id || typeof sessionStorage === "undefined") return "";
  try {
    return (sessionStorage.getItem(KEY_PREFIX + id) || "").trim().toUpperCase();
  } catch {
    return "";
  }
}

export function officialJoinCodeParams(
  tournamentId: string | null | undefined,
): Record<string, string> | undefined {
  const code = officialJoinCodeFor(tournamentId);
  return code ? { code } : undefined;
}
