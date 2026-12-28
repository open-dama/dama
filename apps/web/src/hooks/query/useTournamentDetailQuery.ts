import { restClient } from "@/lib/api";
import { officialJoinCodeFor, officialJoinCodeParams } from "@/lib/official-join-code";
import { useAuthHydrated } from "@/store/auth";
import type { TournamentDetailResponse } from "@/types/tournament";
import { useQuery } from "@tanstack/react-query";

export function tournamentDetailQueryKey(
  token: string | null | undefined,
  tournamentId: string | null | undefined,
) {
  return ["tournament", token ?? "", tournamentId, officialJoinCodeFor(tournamentId)] as const;
}

export function useTournamentDetailQuery(
  token: string | null | undefined,
  tournamentId: string | null | undefined,
  enabled = true,
  pollIntervalMs = 0,
) {
  const hydrated = useAuthHydrated();
  const auth = (token || "").trim();
  const id = (tournamentId || "").trim();
  const pollMs = Number.isFinite(pollIntervalMs) && pollIntervalMs > 0 ? pollIntervalMs : 0;
  return useQuery({
    // Cup prize, live status, and queue flags must match the DB as soon as a game ends.
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: pollMs > 0 ? pollMs : false,
    queryKey: tournamentDetailQueryKey(auth || null, id),
    enabled: hydrated && enabled && Boolean(id),
    queryFn: async () => {
      const { data } = await restClient.get<TournamentDetailResponse>(`/tournaments/${id}`, {
        headers: auth ? { Authorization: `Bearer ${auth}` } : undefined,
        params: officialJoinCodeParams(id),
      });
      return data.tournament;
    },
  });
}
