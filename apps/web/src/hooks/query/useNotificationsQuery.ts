import { restClient } from "@/lib/api";
import { nextSkipFromMeta } from "@/lib/infinite-page-param";
import type { NotificationsListResponse, NotificationsUnreadResponse } from "@/types/notifications";
import { type QueryClient, useInfiniteQuery, useQuery } from "@tanstack/react-query";

export function notificationsUnreadQueryKey(token: string | null | undefined) {
  return ["notifications-unread", token] as const;
}

export function notificationsInfiniteQueryKey(token: string | null | undefined, limit: number) {
  return ["notifications", "infinite", token, limit] as const;
}

/** Refetch inbox and cup scores now so a just-written points award is not held by poll. */
export function refreshPlayerNotifications(qc: QueryClient) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: ["notifications-unread"] }),
    qc.invalidateQueries({ queryKey: ["notifications"] }),
    qc.invalidateQueries({ queryKey: ["tournament-standings"] }),
    qc.invalidateQueries({ queryKey: ["tournament-bracket"] }),
    qc.invalidateQueries({ queryKey: ["tournament-arena-standings"] }),
    qc.invalidateQueries({ queryKey: ["tournament-entries"] }),
    qc.invalidateQueries({ queryKey: ["tournament-entries-paged"] }),
    qc.invalidateQueries({ queryKey: ["event-standings"] }),
    qc.invalidateQueries({ queryKey: ["event-bracket"] }),
    qc.invalidateQueries({ queryKey: ["event-arena-standings"] }),
    qc.invalidateQueries({ queryKey: ["event-entries"] }),
    qc.invalidateQueries({ queryKey: ["event-entries-paged"] }),
    qc.invalidateQueries({ queryKey: ["arena-win-rewards-me"] }),
    qc.invalidateQueries({ queryKey: ["arena-win-rewards-lobby"] }),
    // History and cup cards stay on the 60s session cache unless finish reloads them.
    qc.invalidateQueries({ queryKey: ["matches", "me"] }),
    qc.invalidateQueries({ queryKey: ["tournaments"] }),
    qc.invalidateQueries({ queryKey: ["tournament"] }),
    qc.invalidateQueries({ queryKey: ["event"] }),
    qc.invalidateQueries({ queryKey: ["events-joined"] }),
    qc.invalidateQueries({ queryKey: ["me"] }),
    qc.invalidateQueries({ queryKey: ["wallet"] }),
    qc.invalidateQueries({ queryKey: ["leaderboard"] }),
    qc.invalidateQueries({ queryKey: ["public-player"] }),
    qc.invalidateQueries({ queryKey: ["public-player-matches"] }),
    qc.invalidateQueries({ queryKey: ["public-player-placements"] }),
    qc.invalidateQueries({ queryKey: ["events-public-list"] }),
    qc.invalidateQueries({ queryKey: ["events-list"] }),
    qc.invalidateQueries({ queryKey: ["event-by-code"] }),
    qc.invalidateQueries({ queryKey: ["events-dashboard"] }),
    qc.invalidateQueries({ queryKey: ["my-transactions"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-cup"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-player-cups"] }),
    qc.invalidateQueries({ queryKey: ["cup-campaign-passes"] }),
  ]);
}

export function useNotificationsUnread(token: string | null | undefined) {
  return useQuery({
    queryKey: notificationsUnreadQueryKey(token),
    enabled: Boolean(token),
    staleTime: 0,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data } = await restClient.get<NotificationsUnreadResponse>(
        "/me/notifications/unread-count",
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return data;
    },
    refetchInterval: (query) => {
      const ms = query.state.data?.chrome?.poll_interval_ms;
      return typeof ms === "number" && ms > 0 ? ms : false;
    },
  });
}

export function useNotificationsInfinite(
  token: string | null | undefined,
  limit: number,
  enabled: boolean,
) {
  const pageSize = limit > 0 ? limit : 0;
  return useInfiniteQuery({
    queryKey: notificationsInfiniteQueryKey(token, pageSize),
    enabled: Boolean(token) && pageSize > 0 && enabled,
    // Soft stale window - avoid remount refetch reshuffling the open list (scroll flicker).
    staleTime: 30_000,
    refetchOnMount: true,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data } = await restClient.get<NotificationsListResponse>("/me/notifications", {
        params: { skip: pageParam, limit: pageSize },
        headers: { Authorization: `Bearer ${token}` },
      });
      return data;
    },
    getNextPageParam: (last) => nextSkipFromMeta(last.meta, last.items?.length ?? 0),
  });
}
