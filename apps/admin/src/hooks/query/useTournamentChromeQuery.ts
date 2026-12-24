import { restClient } from "@/lib/api";
import { QueryStale } from "@/lib/query-policy";
import { type TournamentChrome, isTournamentChromeReady } from "@/types/tournament-chrome";
import { useQuery } from "@tanstack/react-query";

export function tournamentChromeQueryKey() {
  // v10: Official visibility and join code labels.
  return ["tournament-chrome", "v10"] as const;
}

export function useTournamentChromeQuery(enabled = true) {
  return useQuery({
    queryKey: tournamentChromeQueryKey(),
    enabled,
    staleTime: QueryStale.platform,
    queryFn: async (): Promise<TournamentChrome> => {
      const { data } = await restClient.get<TournamentChrome>("/public/tournament-chrome");
      if (!isTournamentChromeReady(data)) {
        const msg = (data?.tournament_chrome_unavailable || "").trim();
        throw new Error(msg);
      }
      return data;
    },
  });
}
