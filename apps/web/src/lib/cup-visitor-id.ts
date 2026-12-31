const KEY = "dama_visitor_id";

export function cupVisitorId(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = (window.localStorage.getItem(KEY) || "").trim();
    if (existing) return existing;
    const next =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `v_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    window.localStorage.setItem(KEY, next);
    return next;
  } catch {
    return "";
  }
}

export function cupGps(): Promise<{ latitude?: number; longitude?: number }> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve({});
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve({}),
      { timeout: 8000, maximumAge: 60000 },
    );
  });
}

export function cupDeviceFingerprint(): string {
  if (typeof window === "undefined") return "";
  const parts = [
    navigator.userAgent,
    navigator.language,
    String(screen.width),
    String(screen.height),
    String(screen.colorDepth),
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  ];
  let h = 0;
  const raw = parts.join("|");
  for (let i = 0; i < raw.length; i++) {
    h = (Math.imul(31, h) + raw.charCodeAt(i)) | 0;
  }
  return `web_${Math.abs(h).toString(16)}_${raw.length}`;
}
