import { authHeaders, restClient } from "@/lib/api";
import { officialJoinCodeFor, officialJoinCodeParams } from "@/lib/official-join-code";
import { QueryStale } from "@/lib/query-policy";
import { useAuthStore } from "@/store/auth";
import type { TournamentRosterEntry } from "@/types/tournament";
import { useQuery } from "@tanstack/react-query";

export function tournamentEntriesQueryKey(tournamentId: string | null | undefined) {
  return [
    "tournament-entries",
    tournamentId,
    officialJoinCodeFor(tournamentId),
    useAuthStore.getState().token ?? "",
  ] as const;
}

export function useTournamentEntriesQuery(tournamentId: string | null | undefined, enabled = true) {
  const id = (tournamentId || "").trim();
  return useQuery({
    staleTime: QueryStale.session,
    queryKey: tournamentEntriesQueryKey(id),
    enabled: enabled && Boolean(id),
    queryFn: async () => {
      const { data } = await restClient.get<{ entries: TournamentRosterEntry[] }>(
        `/tournaments/${id}/entries`,
        {
          headers: authHeaders(useAuthStore.getState().token),
          params: officialJoinCodeParams(id),
        },
      );
      return data.entries ?? [];
    },
  });
}
