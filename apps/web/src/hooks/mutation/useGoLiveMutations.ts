"use client";

import { eventGoLiveQueryKey } from "@/hooks/query/useEventGoLiveQuery";
import { authHeaders, restClient } from "@/lib/api";
import type { GoLiveSession, GoLiveSettingsSlice } from "@/types/go-live";
import { useMutation, useQueryClient } from "@tanstack/react-query";

type CreateRes = {
  session: GoLiveSession;
  settings?: GoLiveSettingsSlice;
};

export function useCreateGoLiveMutation(token: string, eventId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (gameId?: string | null) => {
      const trimmed = gameId?.trim();
      const body = trimmed ? { game_id: trimmed } : { game_id: null };
      const { data } = await restClient.post<CreateRes>(
        `/events/${encodeURIComponent(eventId)}/go-live`,
        body,
        { headers: authHeaders(token) },
      );
      return data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: eventGoLiveQueryKey(eventId) });
    },
  });
}

export function useRevokeGoLiveMutation(token: string, eventId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await restClient.post<{ revoked: boolean }>(
        `/events/${encodeURIComponent(eventId)}/go-live/revoke`,
        {},
        { headers: authHeaders(token) },
      );
      return data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: eventGoLiveQueryKey(eventId) });
    },
  });
}

export function usePinGoLiveMutation(token: string, eventId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (gameId: string | null) => {
      const { data } = await restClient.patch<{ session: GoLiveSession }>(
        `/events/${encodeURIComponent(eventId)}/go-live`,
        { game_id: gameId },
        { headers: authHeaders(token) },
      );
      return data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: eventGoLiveQueryKey(eventId) });
    },
  });
}
