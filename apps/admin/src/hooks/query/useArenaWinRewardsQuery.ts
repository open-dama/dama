import type { SkipPaginationMeta } from "@/components/ui/skip-pagination";
import { restClient } from "@/lib/api";
import { QueryStale } from "@/lib/query-policy";
import { requireApiSkipMeta } from "@/lib/skip-pagination";
import { useAuthHydrated } from "@/store/auth";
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
  budget_paid_enabled: boolean;
  budget_paid_unlimited: boolean;
  budget_paid_used?: string;
  budget_paid_remaining?: string;
  budget_paid_pending?: string;
  budget_paid_settled?: string;
  budget_funded_free: string;
  budget_funded_enabled: boolean;
  budget_funded_unlimited: boolean;
  budget_funded_used?: string;
  budget_funded_remaining?: string;
  budget_funded_pending?: string;
  budget_funded_settled?: string;
  budget_showcase_free: string;
  budget_showcase_enabled: boolean;
  budget_showcase_unlimited: boolean;
  budget_showcase_used?: string;
  budget_showcase_remaining?: string;
  budget_showcase_pending?: string;
  budget_showcase_settled?: string;
  podium_rule: string;
  podium_paid: string;
  podium_funded_free: string;
  podium_showcase_free: string;
  max_wins_paid: number;
  max_wins_paid_enabled: boolean;
  max_wins_paid_unlimited: boolean;
  max_wins_funded_free: number;
  max_wins_funded_enabled: boolean;
  max_wins_funded_unlimited: boolean;
  max_wins_showcase_free: number;
  max_wins_showcase_enabled: boolean;
  max_wins_showcase_unlimited: boolean;
  max_reward_paid_usd: string;
  max_reward_paid_usd_enabled: boolean;
  max_reward_paid_usd_unlimited: boolean;
  max_reward_paid_etb: string;
  max_reward_paid_etb_enabled: boolean;
  max_reward_paid_etb_unlimited: boolean;
  max_reward_funded_usd: string;
  max_reward_funded_usd_enabled: boolean;
  max_reward_funded_usd_unlimited: boolean;
  max_reward_funded_etb: string;
  max_reward_funded_etb_enabled: boolean;
  max_reward_funded_etb_unlimited: boolean;
  max_reward_showcase_usd: string;
  max_reward_showcase_usd_enabled: boolean;
  max_reward_showcase_usd_unlimited: boolean;
  max_reward_showcase_etb: string;
  max_reward_showcase_etb_enabled: boolean;
  max_reward_showcase_etb_unlimited: boolean;
  same_opponent_paid_win_limit: number;
  same_opponent_enabled: boolean;
  same_opponent_unlimited: boolean;
  min_moves: number;
  min_moves_enabled: boolean;
  min_moves_unlimited: boolean;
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

export type ArenaWinRewardPayoutsResponse = {
  items: ArenaWinRewardPayoutRow[];
  meta: SkipPaginationMeta;
};

export type ArenaWinRewardPayoutsFilters = {
  q?: string;
  status?: string;
};

export function arenaWinRewardsQueryKey(token: string | null | undefined) {
  return ["arena-win-rewards", token ?? ""] as const;
}

export function arenaWinRewardPayoutsQueryKey(
  token: string | null | undefined,
  skip: number,
  limit: number,
  filters: ArenaWinRewardPayoutsFilters = {},
) {
  return [
    "arena-win-reward-payouts",
    token ?? "",
    skip,
    limit,
    (filters.q || "").trim(),
    (filters.status || "").trim(),
  ] as const;
}

export function useArenaWinRewardsQuery(token: string | null | undefined, enabled: boolean) {
  const hydrated = useAuthHydrated();
  return useQuery({
    queryKey: arenaWinRewardsQueryKey(token),
    staleTime: QueryStale.session,
    enabled: hydrated && Boolean(token) && enabled,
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
  enabled: boolean,
  skip = 0,
  limit = 0,
  filters: ArenaWinRewardPayoutsFilters = {},
) {
  const hydrated = useAuthHydrated();
  const q = (filters.q || "").trim();
  const status = (filters.status || "").trim();
  return useQuery({
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 8000,
    queryKey: arenaWinRewardPayoutsQueryKey(token, skip, limit, { q, status }),
    enabled: hydrated && Boolean(token) && enabled && limit > 0 && skip >= 0,
    placeholderData: (prev) => prev,
    queryFn: async (): Promise<ArenaWinRewardPayoutsResponse> => {
      const { data } = await restClient.get<ArenaWinRewardPayoutsResponse>(
        "/console/arena-win-rewards/payouts",
        {
          headers: { Authorization: `Bearer ${token}` },
          params: {
            skip,
            limit,
            ...(q ? { q } : {}),
            ...(status ? { status } : {}),
          },
        },
      );
      requireApiSkipMeta(data?.meta, "arena win reward payouts meta");
      if (!Array.isArray(data.items)) {
        throw new Error("arena win reward payouts unavailable");
      }
      return { items: data.items, meta: data.meta };
    },
  });
}
