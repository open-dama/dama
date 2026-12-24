import { authHeaders, restClient } from "@/lib/api";
import { officialJoinCodeFor, officialJoinCodeParams } from "@/lib/official-join-code";
import { QueryStale } from "@/lib/query-policy";
import { useAuthStore } from "@/store/auth";
import type { HostedStandingRow } from "@/types/events";
import { useQuery } from "@tanstack/react-query";

export function tournamentStandingsQueryKey(tournamentId: string | null | undefined) {
  return [
    "tournament-standings",
    tournamentId,
    officialJoinCodeFor(tournamentId),
    useAuthStore.getState().token ?? "",
  ] as const;
}

export type TournamentStandingsPayload = {
  standings: HostedStandingRow[];
  format_id: string;
};

export function useTournamentStandingsQuery(
  tournamentId: string | null | undefined,
  enabled = true,
  pollIntervalMs = 0,
) {
  const pollMs = Number.isFinite(pollIntervalMs) && pollIntervalMs > 0 ? pollIntervalMs : 0;
  return useQuery({
    staleTime: QueryStale.session,
    queryKey: tournamentStandingsQueryKey(tournamentId),
    enabled: enabled && Boolean(tournamentId),
    refetchInterval: pollMs > 0 ? pollMs : false,
    queryFn: async (): Promise<TournamentStandingsPayload> => {
      const { data } = await restClient.get<TournamentStandingsPayload>(
        `/tournaments/${tournamentId}/standings`,
        {
          headers: authHeaders(useAuthStore.getState().token),
          params: officialJoinCodeParams(tournamentId),
        },
      );
      return {
        standings: data.standings ?? [],
        format_id: (data.format_id || "").trim(),
      };
    },
  });
}
