import { authHeaders, restClient } from "@/lib/api";
import { officialJoinCodeFor, officialJoinCodeParams } from "@/lib/official-join-code";
import { QueryStale } from "@/lib/query-policy";
import { useAuthStore } from "@/store/auth";
import type { TournamentBracketMatch } from "@/types/tournament";
import { useQuery } from "@tanstack/react-query";

export function tournamentBracketQueryKey(tournamentId: string | null | undefined) {
  return [
    "tournament-bracket",
    tournamentId,
    officialJoinCodeFor(tournamentId),
    useAuthStore.getState().token ?? "",
  ] as const;
}

export function useTournamentBracketQuery(
  tournamentId: string | null | undefined,
  enabled = true,
  pollIntervalMs = 0,
) {
  const id = (tournamentId || "").trim();
  const pollMs = Number.isFinite(pollIntervalMs) && pollIntervalMs > 0 ? pollIntervalMs : 0;
  return useQuery({
    // Lobby poll must not sit on the 60s session cache after a match starts.
    staleTime: pollMs > 0 ? 0 : QueryStale.session,
    queryKey: tournamentBracketQueryKey(id),
    enabled: enabled && Boolean(id),
    refetchInterval: pollMs > 0 ? pollMs : false,
    queryFn: async () => {
      const { data } = await restClient.get<{ bracket: TournamentBracketMatch[] }>(
        `/tournaments/${id}/bracket`,
        {
          headers: authHeaders(useAuthStore.getState().token),
          params: officialJoinCodeParams(id),
        },
      );
      return data.bracket ?? [];
    },
  });
}
