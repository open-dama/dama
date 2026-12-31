import type { ClientNavLink } from "@/types/platform";

/** Find a hosting nav href, including nested Cup campaigns children. */
export function findClientNavHref(links: ClientNavLink[] | undefined, routeKey: string): string {
  const key = (routeKey || "").trim();
  if (!key) return "";
  for (const link of links ?? []) {
    if ((link.route_key || "").trim() === key) {
      const href = (link.href || "").trim();
      if (href) return href;
    }
    const nested = findClientNavHref(link.children, key);
    if (nested) return nested;
  }
  return "";
}

/** Host campaign workspace sits beside the DB Campaigns list href. Fail closed. */
export function hostCampaignWorkspaceHref(
  campaignsHref: string,
  kind: string,
  id: string,
  page: "overview" | "setup" | "offers" | "passes" | "report" = "overview",
): string {
  const list = (campaignsHref || "").trim().replace(/\/+$/, "");
  const entityKind = (kind || "").trim();
  const entityId = (id || "").trim();
  if (!list.endsWith("/campaigns")) return "";
  if (entityKind !== "event" && entityKind !== "tournament") return "";
  if (!entityId) return "";
  return `${list}/${page}?kind=${encodeURIComponent(entityKind)}&id=${encodeURIComponent(entityId)}`;
}

export function hostCampaignPageHref(
  campaignsHref: string,
  page: "overview" | "setup" | "offers" | "passes" | "report" | "list",
): string {
  const list = (campaignsHref || "").trim().replace(/\/+$/, "");
  if (!list.endsWith("/campaigns")) return "";
  if (page === "list") return list;
  return `${list}/${page}`;
}
