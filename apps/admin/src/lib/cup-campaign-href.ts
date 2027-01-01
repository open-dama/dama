const CONSOLE_CAMPAIGN_OPS = /^\/cup-campaigns\/(overview|setup|social|offers|passes|report)$/;

/** Keep the selected cup when opening a Cup campaigns submenu page. */
export function consoleCampaignNavHref(href: string, search: string): string {
  const path = ((href || "").trim().split("?")[0] || "").trim();
  if (!CONSOLE_CAMPAIGN_OPS.test(path)) return (href || "").trim();
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const kind = (params.get("kind") || "").trim();
  const id = (params.get("id") || "").trim();
  if ((kind === "event" || kind === "tournament") && id) {
    return `${path}?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`;
  }
  return path;
}

export const CONSOLE_CAMPAIGN_OPS_CUP_KEY = "dama-cup-campaign-ops-cup";
