"use client";

import {
  type ArenaClockUnitLabels,
  arenaRemainingMs,
  formatArenaRemaining,
} from "@/lib/competition-arena";
import { useEffect, useState } from "react";

type Props = {
  arenaEndsAt: string | null | undefined;
  clockLabel: string;
  units: ArenaClockUnitLabels;
};

export function ArenaClock({ arenaEndsAt, clockLabel, units }: Props) {
  const label = clockLabel.trim();
  const [remaining, setRemaining] = useState(() => arenaRemainingMs(arenaEndsAt));

  useEffect(() => {
    setRemaining(arenaRemainingMs(arenaEndsAt));
    const id = window.setInterval(() => {
      setRemaining(arenaRemainingMs(arenaEndsAt));
    }, 1000);
    return () => window.clearInterval(id);
  }, [arenaEndsAt]);

  if (!label) return null;
  if (remaining <= 0) return null;
  const formatted = formatArenaRemaining(remaining, units);
  if (!formatted) return null;

  return (
    <p className="text-sm font-medium text-[var(--dama-gold)]">
      {label} <span className="tabular-nums">{formatted}</span>
    </p>
  );
}
