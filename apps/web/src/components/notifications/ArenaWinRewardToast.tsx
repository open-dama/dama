"use client";

import { rewardChromeReady } from "@/components/dashboard/ArenaWinRewardsCard";
import { useMarkNotificationRead } from "@/hooks/mutation/useNotificationMutations";
import {
  notificationsInfiniteQueryKey,
  useNotificationsInfinite,
  useNotificationsUnread,
} from "@/hooks/query/useNotificationsQuery";
import { authHeaders, restClient } from "@/lib/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

const KINDS = new Set(["player.arena_win_reward", "player.arena_win_reward_settled"]);

export function ArenaWinRewardToast({ accessToken }: { accessToken?: string | null }) {
  const qc = useQueryClient();
  const markOne = useMarkNotificationRead(accessToken);
  const unread = useNotificationsUnread(accessToken);
  const unreadCount = unread.data?.count ?? 0;
  const open = Boolean(accessToken) && unreadCount > 0;
  const list = useNotificationsInfinite(accessToken, 20, open);
  const seenRef = useRef<Set<string>>(new Set());
  const mutateRef = useRef(markOne.mutate);
  mutateRef.current = markOne.mutate;
  const chromeQuery = useQuery({
    queryKey: ["arena-win-rewards-me", accessToken ?? "", "toast"],
    enabled: Boolean(accessToken),
    queryFn: async () => {
      const { data } = await restClient.get<{
        chrome?: Record<string, string | undefined>;
      }>("/me/arena-win-rewards", {
        headers: authHeaders(accessToken),
      });
      return data;
    },
  });
  const chromeReady = rewardChromeReady(chromeQuery.data?.chrome);

  useEffect(() => {
    if (!accessToken || unreadCount <= 0) return;
    void qc.invalidateQueries({
      queryKey: notificationsInfiniteQueryKey(accessToken, 20),
    });
  }, [accessToken, unreadCount, qc]);

  useEffect(() => {
    if (!chromeReady) return;
    const pages = list.data?.pages ?? [];
    for (const page of pages) {
      for (const item of page.items ?? []) {
        if (!item?.id || item.read || !KINDS.has(item.kind_code || "")) continue;
        if (seenRef.current.has(item.id)) continue;
        seenRef.current.add(item.id);
        const text = (item.body || item.body_args?.[0] || "").trim();
        if (text) toast.success(text);
        mutateRef.current(item.id);
        void qc.invalidateQueries({ queryKey: ["arena-win-rewards-me"] });
        void qc.invalidateQueries({ queryKey: ["arena-win-rewards-lobby"] });
      }
    }
  }, [chromeReady, list.data, qc]);

  return null;
}
