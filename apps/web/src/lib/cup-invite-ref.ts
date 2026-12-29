const CUP_INVITE_REF_KEY = "dama_cup_ref";

export function rememberCupInviteRef(raw?: string | null): void {
  if (typeof window === "undefined") return;
  const next = (raw || "").trim();
  if (!next) return;
  sessionStorage.setItem(CUP_INVITE_REF_KEY, next);
}

export function peekCupInviteRef(): string {
  if (typeof window === "undefined") return "";
  const live = (new URLSearchParams(window.location.search).get("ref") || "").trim();
  if (live) {
    sessionStorage.setItem(CUP_INVITE_REF_KEY, live);
    return live;
  }
  return (sessionStorage.getItem(CUP_INVITE_REF_KEY) || "").trim();
}

export function withCupInviteRef(path: string): string {
  const href = (path || "").trim();
  if (!href || typeof window === "undefined") return href;
  const ref = peekCupInviteRef();
  if (!ref) return href;
  try {
    const url = new URL(href, window.location.origin);
    if (!(url.searchParams.get("ref") || "").trim()) {
      url.searchParams.set("ref", ref);
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return href;
  }
}
