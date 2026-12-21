/** Locale date and time for cup timestamps. Non-timestamp chrome values stay unchanged. */
export function formatCupInstant(raw: string | null | undefined, empty: string): string {
  const value = (raw || "").trim();
  if (!value) return empty;
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return value;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return empty;
  return new Date(ms).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });
}
