/** Map an API board size to the DB chrome label. Options come from board rules, labels from chrome. */
export function boardSizeChromeLabel(
  size: number,
  chrome: { board_size_8_label?: string; board_size_10_label?: string },
): string {
  if (size === 8) return (chrome.board_size_8_label || "").trim();
  if (size === 10) return (chrome.board_size_10_label || "").trim();
  return "";
}

export function allowedBoardSizes(
  rules: { allowed_sizes?: number[] } | null | undefined,
): number[] {
  const raw = rules?.allowed_sizes;
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (const n of raw) {
    if (typeof n === "number" && Number.isFinite(n) && n > 0 && !out.includes(n)) out.push(n);
  }
  return out;
}
