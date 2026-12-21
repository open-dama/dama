import type { EventsCatalog } from "@/types/events";
import type { ClientEnums } from "@/types/platform";

/** Resolve arena format id from platform enums / catalog only (fail-closed empty). */
export function hostedEventArenaFormatId(
  enums?: Pick<ClientEnums, "hosted_event_arena_format"> | null,
  catalog?: Pick<EventsCatalog, "hosted_event_arena_format"> | null,
): string {
  const fromEnums = (enums?.hosted_event_arena_format || "").trim();
  if (fromEnums) return fromEnums;
  return (catalog?.hosted_event_arena_format || "").trim();
}

export function tournamentFormatIsArena(
  formatId: string,
  enums?: Pick<ClientEnums, "hosted_event_arena_format"> | null,
  catalog?: Pick<EventsCatalog, "hosted_event_arena_format"> | null,
): boolean {
  const fid = (formatId || "").trim();
  if (!fid) return false;
  const arenaId = hostedEventArenaFormatId(enums, catalog);
  return fid === arenaId;
}

export function tournamentFormatUsesStandingsOrArenaTable(
  formatId: string,
  catalog: EventsCatalog | null | undefined,
  enums?: Pick<ClientEnums, "hosted_event_arena_format"> | null,
): boolean {
  if (tournamentFormatIsArena(formatId, enums, catalog)) return true;
  const fid = (formatId || "").trim();
  if (!fid || !catalog) return false;
  const ko = (catalog.hosted_event_knockout_format || "").trim();
  if (ko !== "" && fid === ko) return false;
  const rr = (catalog.hosted_event_round_robin_format || "").trim();
  const sw = (catalog.hosted_event_swiss_format || "").trim();
  const gk = (catalog.hosted_event_groups_knockout_format || "").trim();
  return fid === rr || fid === sw || fid === gk;
}

export function parseDefaultArenaDurationMinutes(
  enums?: Pick<ClientEnums, "competition_arena_default_duration_minutes"> | null,
): number | null {
  const n = Number.parseInt(
    String(enums?.competition_arena_default_duration_minutes || "").trim(),
    10,
  );
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function arenaRemainingMs(
  arenaEndsAt: string | null | undefined,
  nowMs = Date.now(),
): number {
  const raw = (arenaEndsAt || "").trim();
  if (!raw) return 0;
  const end = Date.parse(raw);
  if (!Number.isFinite(end)) return 0;
  return Math.max(0, end - nowMs);
}

export function arenaClockActive(
  arenaEndsAt: string | null | undefined,
  nowMs = Date.now(),
): boolean {
  return arenaRemainingMs(arenaEndsAt, nowMs) > 0;
}

export type ArenaClockUnitLabels = {
  days?: string;
  hours?: string;
  minutes?: string;
  seconds?: string;
};

/** Remaining arena time with DB unit labels. Empty when any unit label is missing. */
export function formatArenaRemaining(ms: number, units: ArenaClockUnitLabels): string {
  const daysLabel = (units.days || "").trim();
  const hoursLabel = (units.hours || "").trim();
  const minutesLabel = (units.minutes || "").trim();
  const secondsLabel = (units.seconds || "").trim();
  if (!daysLabel || !hoursLabel || !minutesLabel || !secondsLabel) return "";
  if (!Number.isFinite(ms) || ms <= 0) return "";
  const totalSec = Math.ceil(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} ${daysLabel}`);
  if (days > 0 || hours > 0) parts.push(`${hours} ${hoursLabel}`);
  parts.push(`${minutes} ${minutesLabel}`);
  parts.push(`${String(seconds).padStart(2, "0")} ${secondsLabel}`);
  return parts.join(" ");
}
