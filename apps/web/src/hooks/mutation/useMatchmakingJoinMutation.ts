import { restClient } from "@/lib/api";
import { invalidateMatchmaking } from "@/lib/invalidate";
import type { MatchmakingJoinResult } from "@/types/player";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useMatchmakingJoinMutation(token: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { boardSize: number }): Promise<MatchmakingJoinResult> => {
      if (!token) throw new Error("");
      const { data: rules } = await restClient.get<{ allowed_sizes?: number[] }>("/game/rules");
      const allowed = Array.isArray(rules?.allowed_sizes) ? rules.allowed_sizes : [];
      if (!allowed.includes(input.boardSize)) {
        throw new Error("");
      }
      const { data } = await restClient.post<MatchmakingJoinResult>(
        "/matchmaking/join",
        { board_size: input.boardSize },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return data;
    },
    onSuccess: () => {
      void invalidateMatchmaking(qc, token);
    },
  });
}
