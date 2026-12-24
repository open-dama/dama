import { restClient } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";

export type ArenaWinRewardSettings = {
  enabled: boolean;
  account_unlock_wins: number;
  cup_gate_wins: number;
  count_mode: string;
  rate_usd: string;
  rate_etb: string;
  rate_paid_usd: string;
  rate_paid_etb: string;
  rate_funded_usd: string;
  rate_funded_etb: string;
  rate_showcase_usd: string;
  rate_showcase_etb: string;
  withdrawal_threshold_usd: string;
  withdrawal_threshold_etb: string;
  paid_enabled: boolean;
  funded_free_enabled: boolean;
  showcase_free_enabled: boolean;
  budget_paid: string;
  budget_funded_free: string;
  budget_showcase_free: string;
  podium_rule: string;
  podium_paid: string;
  podium_funded_free: string;
  podium_showcase_free: string;
  max_paid_wins_per_player_cup: number;
  max_wins_paid: number;
  max_wins_funded_free: number;
  max_wins_showcase_free: number;
  max_reward_per_player_cup: string;
  max_reward_usd: string;
  max_reward_etb: string;
  max_reward_paid_usd: string;
  max_reward_paid_etb: string;
  max_reward_funded_usd: string;
  max_reward_funded_etb: string;
  max_reward_showcase_usd: string;
  max_reward_showcase_etb: string;
  same_opponent_paid_win_limit: number;
  min_moves: number;
  count_forfeit_wins: boolean;
};

export type ArenaWinRewardPayoutRow = {
  id: string;
  entity_kind: string;
  entity_id: string;
  user_id: string;
  eligible_wins: number;
  amount: number;
  currency: string;
  status: string;
  skip_reason: string;
  entity_title: string;
};

export function arenaWinRewardsQueryKey(token: string | null | undefined) {
  return ["arena-win-rewards", token ?? ""] as const;
}

export function useArenaWinRewardsQuery(token: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: arenaWinRewardsQueryKey(token),
    enabled: Boolean(token) && enabled,
    queryFn: async () => {
      const { data } = await restClient.get<{
        settings: ArenaWinRewardSettings;
        chrome: Record<string, string>;
      }>("/console/arena-win-rewards", {
        headers: { Authorization: `Bearer ${token}` },
      });
      return data;
    },
  });
}

export function useArenaWinRewardPayoutsQuery(
  token: string | null | undefined,
  q: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["arena-win-reward-payouts", token ?? "", q] as const,
    enabled: Boolean(token) && enabled,
    queryFn: async () => {
      const { data } = await restClient.get<{ items: ArenaWinRewardPayoutRow[] }>(
        "/console/arena-win-rewards/payouts",
        {
          headers: { Authorization: `Bearer ${token}` },
          params: { q },
        },
      );
      return data.items ?? [];
    },
  });
}
