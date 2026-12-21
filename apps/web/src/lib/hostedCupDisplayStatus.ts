/** Organizer cup status: Live/Finished from timestamps, otherwise the API status label. */

export type HostedCupLifecycleChrome = {
  filter_lifecycle_live_label?: string;
  filter_lifecycle_finished_label?: string;
};

export function hostedCupDisplayStatus(
  cup:
    | {
        status_label?: string | null;
        started_at?: string | null;
        finished_at?: string | null;
        cancelled_at?: string | null;
      }
    | null
    | undefined,
  chrome: HostedCupLifecycleChrome | null | undefined,
): string {
  if (!cup) return "";
  if ((cup.cancelled_at || "").trim()) {
    return (cup.status_label || "").trim();
  }
  if ((cup.finished_at || "").trim()) {
    return (
      (chrome?.filter_lifecycle_finished_label || "").trim() || (cup.status_label || "").trim()
    );
  }
  if ((cup.started_at || "").trim()) {
    return (chrome?.filter_lifecycle_live_label || "").trim() || (cup.status_label || "").trim();
  }
  return (cup.status_label || "").trim();
}
