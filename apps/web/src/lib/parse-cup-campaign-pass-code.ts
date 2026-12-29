/** Normalize a scanned or typed cup campaign pass payload into the stored code. */
export function parseCupCampaignPassCode(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const fromJson = extractFromJson(trimmed);
  if (fromJson) return fromJson;

  const fromUrl = extractFromUrl(trimmed);
  if (fromUrl) return fromUrl;

  return normalizePassCode(trimmed);
}

function normalizePassCode(value: string): string | null {
  let cleaned = value.trim();
  if (!cleaned) return null;
  try {
    cleaned = decodeURIComponent(cleaned).trim();
  } catch {
    cleaned = value.trim();
  }
  cleaned = cleaned.replace(/\s+/g, "").toUpperCase();
  return cleaned || null;
}

function extractFromJson(raw: string): string | null {
  if (!raw.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const candidate = parsed.code;
    if (typeof candidate === "string") {
      return normalizePassCode(candidate);
    }
  } catch {
    return null;
  }
  return null;
}

function extractFromUrl(raw: string): string | null {
  const candidate = raw.includes("://")
    ? raw
    : raw.startsWith("/")
      ? `https://scan.local${raw}`
      : "";
  if (!candidate) return null;
  try {
    const url = new URL(candidate);
    const queryCode = url.searchParams.get("code");
    if (queryCode) return normalizePassCode(queryCode);
    const segments = url.pathname.split("/").filter(Boolean);
    const last = segments[segments.length - 1] || "";
    if (last && last.toLowerCase() !== "qr.png") {
      return normalizePassCode(last);
    }
    if (segments.length >= 2 && (segments[segments.length - 1] || "").toLowerCase() === "qr.png") {
      return normalizePassCode(segments[segments.length - 2] || "");
    }
  } catch {
    return null;
  }
  return null;
}
