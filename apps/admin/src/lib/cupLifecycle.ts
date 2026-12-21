/** Official and hosted cup display status from timestamps. Stored enums stay separate. */

export type CupLifecycleLabelChrome = {
  filter_lifecycle_open_label?: string;
  filter_lifecycle_live_label?: string;
  filter_lifecycle_finished_label?: string;
};

export function officialTournamentDisplayStatus(
  cup: {
    status?: string | null;
    startedAt?: string | null;
    finishedAt?: string | null;
  },
  chrome: CupLifecycleLabelChrome | null | undefined,
  enumLabel: string,
  archivedStatus: string,
): string {
  if ((cup.finishedAt || "").trim()) {
    return (chrome?.filter_lifecycle_finished_label || "").trim();
  }
  const archived = (archivedStatus || "").trim();
  if ((cup.startedAt || "").trim() && (!archived || (cup.status || "").trim() !== archived)) {
    return (chrome?.filter_lifecycle_live_label || "").trim();
  }
  return (enumLabel || "").trim();
}

export function hostedEventDisplayStatus(
  cup: {
    status_label?: string | null;
    started_at?: string | null;
    finished_at?: string | null;
    cancelled_at?: string | null;
  },
  chrome: CupLifecycleLabelChrome | null | undefined,
): string {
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
