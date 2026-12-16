"use client";

import { authHeaders, restClient } from "@/lib/api";
import type { GoLiveStatusResponse } from "@/types/go-live";
import { useQuery } from "@tanstack/react-query";

export function eventGoLiveQueryKey(eventId: string | null) {
  return ["event-go-live", eventId] as const;
}

export function useEventGoLiveQuery(eventId: string, token: string, enabled: boolean) {
  return useQuery({
    queryKey: eventGoLiveQueryKey(eventId),
    enabled: Boolean(eventId) && Boolean(token) && enabled,
    queryFn: async () => {
      const { data } = await restClient.get<GoLiveStatusResponse>(
        `/events/${encodeURIComponent(eventId)}/go-live`,
        { headers: authHeaders(token) },
      );
      return data;
    },
    staleTime: 5_000,
  });
}
