import { restClient } from "@/lib/api";
import { QueryStale } from "@/lib/query-policy";
import type { BoardRules } from "@/types";
import { useQuery } from "@tanstack/react-query";

export const publicBoardRulesQueryKey = ["public-board-rules"] as const;

/** Public FMJD board rules. Tournament create uses this so progression.write is not required. */
export function usePublicBoardRulesQuery(enabled = true) {
  return useQuery({
    staleTime: QueryStale.platform,
    queryKey: publicBoardRulesQueryKey,
    enabled,
    queryFn: async (): Promise<BoardRules> => {
      const { data } = await restClient.get<BoardRules>("/game/rules");
      return data;
    },
  });
}
