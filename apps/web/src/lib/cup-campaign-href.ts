/** Host campaign workspace sits beside the DB Campaigns list href. Fail closed. */
export function hostCampaignWorkspaceHref(campaignsHref: string, kind: string, id: string): string {
  const list = (campaignsHref || "").trim().replace(/\/+$/, "");
  const entityKind = (kind || "").trim();
  const entityId = (id || "").trim();
  if (!list.endsWith("/campaigns")) return "";
  if (entityKind !== "event" && entityKind !== "tournament") return "";
  if (!entityId) return "";
  return `${list.slice(0, -1)}?kind=${encodeURIComponent(entityKind)}&id=${encodeURIComponent(entityId)}`;
}
