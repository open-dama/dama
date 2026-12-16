import type { EventsAdminChrome } from "@/types/events-admin-chrome";
import type { EventsCatalogConfig } from "@/types/events-catalog";

/** First invalid catalog field (save-time), matching API validateEventsCatalog. */
export type EventsCatalogFieldIssue = {
  fieldId: string;
  errorKey: keyof EventsAdminChrome;
};

export function firstEventsCatalogFieldIssue(
  draft: EventsCatalogConfig,
): EventsCatalogFieldIssue | null {
  const len = draft.join_code_length;
  if (!Number.isInteger(len) || len < 4 || len > 16) {
    return { fieldId: "events-join-code-length", errorKey: "err_join_code_length" };
  }
  const commission = draft.entry_fee_commission_percent;
  if (
    typeof commission !== "number" ||
    !Number.isFinite(commission) ||
    commission < 0 ||
    commission > 100
  ) {
    return { fieldId: "events-entry-commission", errorKey: "err_entry_fee_commission" };
  }
  const mult = draft.public_host_fee_multiplier;
  if (typeof mult !== "number" || !Number.isFinite(mult) || !(mult > 0)) {
    return { fieldId: "events-public-host-mult", errorKey: "err_public_host_fee_multiplier" };
  }
  for (const code of draft.report_reason_codes || []) {
    const label = (draft.report_reason_labels?.[code] || "").trim();
    if (!label) {
      return {
        fieldId: `events-report-reason-label-${code}`,
        errorKey: "err_report_reason_label_required",
      };
    }
  }
  let enabledFormat = false;
  for (const f of draft.formats || []) {
    if (!(f.label || "").trim()) {
      return {
        fieldId: `events-format-label-${f.id}`,
        errorKey: "err_format_label_required",
      };
    }
    if (f.enabled) enabledFormat = true;
  }
  if (!enabledFormat) {
    const first = draft.formats?.[0];
    return {
      fieldId: first ? `events-format-enabled-${first.id}` : "events-join-code-length",
      errorKey: "err_format_enabled_required",
    };
  }
  const swiss = draft.swiss_rounds_by_max_players || {};
  const swissKeys = Object.keys(swiss);
  if (swissKeys.length === 0) {
    return { fieldId: "events-join-code-length", errorKey: "err_swiss_rounds_required" };
  }
  for (const maxKey of swissKeys.sort((a, b) => Number(a) - Number(b))) {
    const rounds = swiss[maxKey];
    if (typeof rounds !== "number" || !Number.isInteger(rounds) || rounds < 1) {
      return {
        fieldId: `events-swiss-rounds-${maxKey}`,
        errorKey: "err_swiss_rounds_required",
      };
    }
  }
  if (
    !Number.isInteger(draft.groups_knockout_target_group_size) ||
    draft.groups_knockout_target_group_size < 2
  ) {
    return { fieldId: "events-groups-size", errorKey: "err_groups_knockout_size" };
  }
  if (
    !Number.isInteger(draft.groups_knockout_advance_per_group) ||
    draft.groups_knockout_advance_per_group < 1
  ) {
    return { fieldId: "events-groups-advance", errorKey: "err_groups_knockout_advance" };
  }
  for (const f of draft.formats || []) {
    const n = draft.min_players_to_start?.[f.id];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 2) {
      return {
        fieldId: `events-min-players-${f.id}`,
        errorKey: "err_min_players_required",
      };
    }
  }
  return null;
}

export function eventsCatalogFieldError(
  draft: EventsCatalogConfig,
  fieldId: string,
  chrome: Required<EventsAdminChrome>,
  attempted: boolean,
): string | undefined {
  if (!attempted) return undefined;
  const issue = firstEventsCatalogFieldIssue(draft);
  if (!issue || issue.fieldId !== fieldId) return undefined;
  return (chrome[issue.errorKey] || "").trim() || undefined;
}

/** Scroll to and focus a catalog control (tournaments / media-pool parity). */
export function focusEventsCatalogField(fieldId: string): void {
  const el = document.getElementById(fieldId);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  window.setTimeout(() => {
    if (el instanceof HTMLElement) el.focus();
  }, 120);
}
