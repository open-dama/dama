import type { QueryClient } from "@tanstack/react-query";

/** Drop account-scoped cache on login/logout without wiping platform enums/nav. */
export function removeAccountScopedQueries(qc: QueryClient) {
  const roots = [
    "me",
    "wallet",
    "payment-route",
    "player-geo",
    "detect-browser-country",
    "ads-serve",
    "ad-campaigns",
    "ad-analytics",
    "publisher-dashboard",
    "matchmaking-status",
    "game-state",
    "public-player",
    "tournaments",
    "leaderboard",
    "events-dashboard",
    "events-analytics",
    "events-list",
    "events-joined",
    "event",
    "event-by-code",
    "event-entries",
    "event-entries-paged",
    "event-live-boards",
    "event-bracket",
    "event-share",
    "cup-campaign-manage",
    "cup-campaign-passes",
    "cup-campaign-passes-paged",
    "cup-campaign-members-paged",
    "cup-campaign-invites-paged",
    "cup-campaign-ledger-paged",
    "cup-campaign-social-paged",
    "cup-campaign-cup",
    "cup-campaign-lobby",
    "cup-campaign-game",
    "cup-campaign-mine",
    "cup-campaign-mine-picker",
    "cup-campaign-player-cups",
    "cup-campaign-history",
    "cup-campaign-prize-quote",
    "host-door-card",
    "host-door",
    "cup-social-session",
  ] as const;
  for (const root of roots) {
    void qc.removeQueries({ queryKey: [root] });
  }
}

/** Prefix-matched invalidation helpers used by mutations. */
export function invalidateWallet(qc: QueryClient) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: ["wallet"] }),
    qc.invalidateQueries({ queryKey: ["my-transactions"] }),
    qc.invalidateQueries({ queryKey: ["my-receipts"] }),
    qc.invalidateQueries({ queryKey: ["my-receipt"] }),
  ]);
}

export function invalidatePaymentRoute(qc: QueryClient) {
  return qc.invalidateQueries({ queryKey: ["payment-route"] });
}

export function invalidateMatchmaking(qc: QueryClient, token?: string | null) {
  return token
    ? qc.invalidateQueries({ queryKey: ["matchmaking-status", token] })
    : qc.invalidateQueries({ queryKey: ["matchmaking-status"] });
}

export function invalidateTournaments(qc: QueryClient) {
  return qc.invalidateQueries({ queryKey: ["tournaments"] });
}

export function invalidateTournamentCup(qc: QueryClient, tournamentId?: string | null) {
  const id = (tournamentId || "").trim();
  return Promise.all([
    invalidateTournaments(qc),
    id
      ? qc.invalidateQueries({ queryKey: ["tournament", id] })
      : qc.invalidateQueries({ queryKey: ["tournament"] }),
    id
      ? qc.invalidateQueries({ queryKey: ["tournament-bracket", id] })
      : qc.invalidateQueries({ queryKey: ["tournament-bracket"] }),
    id
      ? qc.invalidateQueries({ queryKey: ["tournament-entries", id] })
      : qc.invalidateQueries({ queryKey: ["tournament-entries"] }),
    qc.invalidateQueries({ queryKey: ["tournament-entries-paged"] }),
  ]);
}

export function invalidateMe(qc: QueryClient, token?: string | null) {
  return token
    ? qc.invalidateQueries({ queryKey: ["me", token] })
    : qc.invalidateQueries({ queryKey: ["me"] });
}

export function invalidateLeaderboard(qc: QueryClient) {
  return qc.invalidateQueries({ queryKey: ["leaderboard"] });
}

/** Publisher dashboard stats only. Does not touch player lobby serve (ads-serve). */
export function invalidateAdPublisherStats(qc: QueryClient) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: ["ad-campaigns"] }),
    qc.invalidateQueries({ queryKey: ["ad-analytics"] }),
    qc.invalidateQueries({ queryKey: ["publisher-dashboard"] }),
  ]);
}

/** Publisher mutations that change inventory also refresh lobby serve ranking. */
export function invalidateAdPublisher(qc: QueryClient, token?: string | null) {
  void token;
  return Promise.all([
    invalidateAdPublisherStats(qc),
    qc.invalidateQueries({ queryKey: ["ads-serve"] }),
  ]);
}

export function invalidateCupCampaign(qc: QueryClient) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: ["cup-campaign-manage"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-chrome"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-passes"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-passes-paged"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-members-paged"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-invites-paged"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-ledger-paged"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-social-paged"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-cup"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-lobby"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-game"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-mine"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-mine-picker"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-player-cups"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-history"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-prize-quote"] }),
    qc.invalidateQueries({ queryKey: ["host-door-card"] }),
    qc.invalidateQueries({ queryKey: ["host-door"] }),
    qc.invalidateQueries({ queryKey: ["cup-social-session"] }),
    qc.invalidateQueries({ queryKey: ["events-dashboard"] }),
    qc.invalidateQueries({ queryKey: ["events-analytics"] }),
    qc.invalidateQueries({ queryKey: ["client-nav-full"] }),
    qc.invalidateQueries({ queryKey: ["client-nav"] }),
    qc.invalidateQueries({ queryKey: ["feature-flags"] }),
    qc.invalidateQueries({ queryKey: ["rest-feature-flags"] }),
  ]);
}

export function invalidateEvents(qc: QueryClient, eventId?: string | null) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: ["events-dashboard"] }),
    qc.invalidateQueries({ queryKey: ["events-analytics"] }),
    qc.invalidateQueries({ queryKey: ["events-list"] }),
    qc.invalidateQueries({ queryKey: ["events-public-list"] }),
    qc.invalidateQueries({ queryKey: ["events-joined"] }),
    qc.invalidateQueries({ queryKey: ["event-entries"] }),
    qc.invalidateQueries({ queryKey: ["event-entries-paged"] }),
    qc.invalidateQueries({ queryKey: ["event-live-boards"] }),
    qc.invalidateQueries({ queryKey: ["event-by-code"] }),
    eventId
      ? qc.invalidateQueries({ queryKey: ["event", eventId] })
      : qc.invalidateQueries({ queryKey: ["event"] }),
    eventId
      ? qc.invalidateQueries({ queryKey: ["event-bracket", eventId] })
      : qc.invalidateQueries({ queryKey: ["event-bracket"] }),
    eventId
      ? qc.invalidateQueries({ queryKey: ["event-share", eventId] })
      : qc.invalidateQueries({ queryKey: ["event-share"] }),
  ]);
}

export function invalidateFeatureFlags(qc: QueryClient) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: ["feature-flags"] }),
    qc.invalidateQueries({ queryKey: ["rest-feature-flags"] }),
    // Community list + Host Public seed read public_events_enabled from catalog.
    qc.invalidateQueries({ queryKey: ["events-catalog"] }),
    qc.invalidateQueries({ queryKey: ["events-public-list"] }),
    qc.invalidateQueries({ queryKey: ["client-nav-full"] }),
    qc.invalidateQueries({ queryKey: ["client-nav"] }),
    invalidateCupCampaign(qc),
  ]);
}

export function invalidatePublicPlayer(qc: QueryClient, playerId?: string | null) {
  return Promise.all([
    playerId
      ? qc.invalidateQueries({ queryKey: ["public-player", playerId] })
      : qc.invalidateQueries({ queryKey: ["public-player"] }),
    playerId
      ? qc.invalidateQueries({ queryKey: ["public-player-matches", playerId] })
      : qc.invalidateQueries({ queryKey: ["public-player-matches"] }),
    playerId
      ? qc.invalidateQueries({ queryKey: ["public-player-placements", playerId] })
      : qc.invalidateQueries({ queryKey: ["public-player-placements"] }),
  ]);
}

/** Surfaces that embed avatar URLs (lists, seats, friends, chat) after upload or WS. */
export function invalidateAvatarSurfaces(qc: QueryClient, playerId?: string | null) {
  return Promise.all([
    // Always invalidate the whole public-player family so nested friends_preview
    // on other profiles refetch (write-through patches first; this is backup).
    invalidatePublicPlayer(qc),
    invalidateLeaderboard(qc),
    invalidateMe(qc),
    qc.invalidateQueries({ queryKey: ["friends"] }),
    qc.invalidateQueries({ queryKey: ["players"] }),
    qc.invalidateQueries({ queryKey: ["games", "live"] }),
    qc.invalidateQueries({ queryKey: ["games", "spectators"] }),
    qc.invalidateQueries({ queryKey: ["dms"] }),
    qc.invalidateQueries({ queryKey: ["game-chat"] }),
    qc.invalidateQueries({ queryKey: ["games"], predicate: (q) => q.queryKey.includes("votes") }),
    playerId
      ? qc.invalidateQueries({ queryKey: ["public-player-matches", playerId] })
      : Promise.resolve(),
  ]);
}
