import { adminConsoleChromeQueryKey } from "@/hooks/query/useAdminConsoleChromeQuery";
import {
  arenaWinRewardsQueryKey,
  type ArenaWinRewardSettings,
} from "@/hooks/query/useArenaWinRewardsQuery";
import { restClient } from "@/lib/api";
import type { AdminConsoleChrome } from "@/types/admin-console-chrome";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export function useSaveArenaWinRewardsMutation(token: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: ArenaWinRewardSettings) => {
      const { data } = await restClient.put<{ settings: ArenaWinRewardSettings }>(
        "/console/arena-win-rewards",
        payload,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return data.settings;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: arenaWinRewardsQueryKey(token) });
      const chrome = qc.getQueryData<AdminConsoleChrome>(adminConsoleChromeQueryKey());
      const msg = (chrome?.arena_win_rewards?.toast_saved || "").trim();
      if (msg) toast.success(msg);
    },
    onError: () => {
      const chrome = qc.getQueryData<AdminConsoleChrome>(adminConsoleChromeQueryKey());
      const msg = (chrome?.arena_win_rewards?.toast_failed || "").trim();
      if (msg) toast.error(msg);
    },
  });
}

export function useSaveArenaWinRewardChromeMutation(token: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Record<string, string>) => {
      const { data } = await restClient.put<{ chrome: Record<string, string> }>(
        "/console/arena-win-rewards/chrome",
        payload,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return data.chrome;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: arenaWinRewardsQueryKey(token) });
      const chrome = qc.getQueryData<AdminConsoleChrome>(adminConsoleChromeQueryKey());
      const msg = (chrome?.arena_win_rewards?.toast_saved || "").trim();
      if (msg) toast.success(msg);
    },
    onError: () => {
      const chrome = qc.getQueryData<AdminConsoleChrome>(adminConsoleChromeQueryKey());
      const msg = (chrome?.arena_win_rewards?.toast_failed || "").trim();
      if (msg) toast.error(msg);
    },
  });
}

export function useSettleArenaWinRewardsMutation(token: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await restClient.post<{ due: number; settled: number; failed: number }>(
        "/console/arena-win-rewards/settle",
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["arena-win-reward-payouts"] });
      const chrome = qc.getQueryData<AdminConsoleChrome>(adminConsoleChromeQueryKey());
      const msg = (chrome?.arena_win_rewards?.toast_settled || "").trim();
      if (msg) toast.success(msg);
    },
    onError: () => {
      const chrome = qc.getQueryData<AdminConsoleChrome>(adminConsoleChromeQueryKey());
      const msg = (chrome?.arena_win_rewards?.toast_failed || "").trim();
      if (msg) toast.error(msg);
    },
  });
}
