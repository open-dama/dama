import { restClient } from "@/lib/api";
import type { HostedEvent } from "@/types/events";
import { useQuery } from "@tanstack/react-query";

export function eventQueryKey(id: string | null | undefined) {
  return ["event", id] as const;
}

export function useEventQuery(id: string | null | undefined, enabled = true, pollIntervalMs = 0) {
  const pollMs = Number.isFinite(pollIntervalMs) && pollIntervalMs > 0 ? pollIntervalMs : 0;
  return useQuery({
    // Cup prize, live status, and queue flags must match the DB as soon as a game ends.
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: pollMs > 0 ? pollMs : false,
    queryKey: eventQueryKey(id),
    enabled: enabled && Boolean(id),
    queryFn: async () => {
      const { data } = await restClient.get<HostedEvent>(`/events/${id}`);
      return data;
    },
  });
}
