import { restClient } from "@/lib/api";
import { useAuthHydrated } from "@/store/auth";
import type { EventsDashboard } from "@/types/events";
import { useQuery } from "@tanstack/react-query";

export function eventsDashboardQueryKey(token: string | null | undefined) {
  return ["events-dashboard", token] as const;
}

export function useEventsDashboardQuery(token: string | null | undefined) {
  const hydrated = useAuthHydrated();
  return useQuery({
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 8000,
    queryKey: eventsDashboardQueryKey(token),
    enabled: hydrated && Boolean(token),
    queryFn: async () => {
      const { data } = await restClient.get<EventsDashboard>("/events/dashboard", {
        headers: { Authorization: `Bearer ${token}` },
      });
      return data;
    },
  });
}
