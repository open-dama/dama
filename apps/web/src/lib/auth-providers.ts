import { isApiClientError } from "@/lib/api-client-error";
import type { AuthProvidersResponse } from "@/types/auth-providers";
import { playerTournamentDiscoveryHref } from "./competition-cup-source";

/** Provider ids come only from auth-providers API (Google-only while DB lists google). */
export type AuthProviderId = string;

function parseProviderList(raw: string[]): AuthProviderId[] {
  return raw.map((p) => p.trim().toLowerCase()).filter(Boolean);
}

export type AllowedAuthProvidersResult = {
  ok: boolean;
  providers: AuthProviderId[];
  chrome: AuthProvidersResponse | null;
};

/** Database-only allow-list + chrome from GET /public/auth-providers. No env fallback. */
export async function fetchAllowedAuthProviders(
  apiBase?: string,
): Promise<AllowedAuthProvidersResult> {
  const base = (apiBase || process.env.NEXT_PUBLIC_REST_URL || "").replace(/\/$/, "");
  if (!base) return { ok: false, providers: [], chrome: null };
  try {
    const res = await fetch(`${base}/public/auth-providers`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) return { ok: false, providers: [], chrome: null };
    const body = (await res.json()) as AuthProvidersResponse;
    return {
      ok: true,
      providers: parseProviderList(body.providers ?? []),
      chrome: body,
    };
  } catch {
    return { ok: false, providers: [], chrome: null };
  }
}

export function isAllowedAuthProvider(
  provider: string | undefined | null,
  allowList: AuthProviderId[] | undefined,
): boolean {
  if (!provider || !allowList || allowList.length === 0) return false;
  return allowList.includes(provider.toLowerCase());
}

export function isSafeAppPath(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//");
}

/**
 * Normalize a post-login path; reject auth routes and unsafe values.
 * Never keep `/dashboard` as an OAuth return - portal is opened intentionally
 * from the signed-in Overview menu, not as a post-login dump.
 */
export function sanitizeLoginNext(next: string | null | undefined, fallback = "/"): string {
  let path = (next || "").trim();
  if (!path || !isSafeAppPath(path) || path.startsWith("/auth/")) {
    path = (fallback || "/").trim() || "/";
  }
  if (path === "/dashboard" || path.startsWith("/dashboard?")) {
    path = "/";
  }
  // Legacy Events browse must not survive OAuth / sign-in return (one Tournament word).
  path = playerTournamentDiscoveryHref(path);
  if (!isSafeAppPath(path) || path.startsWith("/auth/")) {
    return "/";
  }
  return path;
}

/** Alias: casual defaults use the same rules as sanitizeLoginNext. */
export function sanitizeCasualLoginDefault(
  next: string | null | undefined,
  fallback = "/",
): string {
  return sanitizeLoginNext(next, fallback);
}

/** Resolve login path from auth-providers chrome only (fail closed → empty). */
export function resolveLoginPath(chrome: AuthProvidersResponse | null | undefined): string {
  const fromApi = (chrome?.site?.path_login || chrome?.site?.nav_sign_in_href || "").trim();
  if (fromApi && isSafeAppPath(fromApi)) return fromApi;
  return "";
}

/** Resolve oauth-complete path from chrome only. */
export function resolveOAuthCompletePath(chrome: AuthProvidersResponse | null | undefined): string {
  const fromApi = (chrome?.site?.path_oauth_complete || "").trim();
  if (fromApi && isSafeAppPath(fromApi)) return fromApi;
  return "";
}

/** Map mint failures to login `?error=` codes. Prefer API `error_key`. */
export function oauthLoginErrorCode(err: unknown): string {
  const key = isApiClientError(err) ? (err.errorKey || "").trim() : "";
  if (
    key === "login_missing_supabase_env" ||
    key === "login_auth_providers_unavailable" ||
    key === "err_email_policy_unavailable" ||
    key === "err_invalid_oauth_token"
  ) {
    return "auth_providers_unavailable";
  }
  if (key === "login_provider_disabled_message") return "provider_not_allowed";
  if (key === "err_oauth_email_denied") return "oauth_email_denied";
  if (key === "login_oauth_email_missing") return "oauth_email_missing";

  const detail = err instanceof Error ? err.message : "";
  const lower = detail.toLowerCase();
  if (lower.includes("supabase auth unavailable") || lower.includes("jwt secret")) {
    return "auth_providers_unavailable";
  }
  if (lower.includes("provider not allowed") || lower.includes("provider is not enabled")) {
    return "provider_not_allowed";
  }
  if (lower.includes("email domain")) return "oauth_email_denied";
  if (lower.includes("email address")) return "oauth_email_missing";
  return "oauth_exchange_failed";
}

/** Chrome copy for a login `?error=` code. Fail closed to empty, never invent English. */
export function oauthLoginChromeMessage(
  chrome: AuthProvidersResponse | null | undefined,
  errorCode: string,
): string {
  if (!chrome) return "";
  if (errorCode === "missing_supabase_env") return (chrome.login_missing_supabase_env || "").trim();
  if (errorCode === "oauth_exchange_failed")
    return (chrome.login_oauth_exchange_failed || "").trim();
  if (errorCode === "oauth_email_missing") return (chrome.login_oauth_email_missing || "").trim();
  if (errorCode === "oauth_email_denied") return (chrome.login_oauth_email_denied || "").trim();
  if (errorCode === "provider_not_allowed" || errorCode === "provider_missing") {
    return (chrome.login_provider_disabled_message || "").trim();
  }
  if (errorCode === "auth_providers_unavailable") {
    return (chrome.login_auth_providers_unavailable || "").trim();
  }
  if (errorCode === "login_default_next_missing") {
    return (chrome.login_default_next_missing || "").trim();
  }
  return (chrome.login_failed_message || "").trim();
}
