import { restClient } from "@/lib/api";
import { ApiClientError } from "@/lib/api-client-error";
import { QueryStale } from "@/lib/query-policy";
import { type AdminConsoleChrome, isAdminConsoleChromeReady } from "@/types/admin-console-chrome";
import { useQuery } from "@tanstack/react-query";

export function adminConsoleChromeQueryKey() {
  // v16: Arena win rewards no-reward dashboard status (migration 601).
  // v17: prize-settle tab link (migration 602).
  // v18: admin labels for reward row status and skip reason (migration 603).
  // v19: Continue this Arena href copy labels (migration 606).
  // v20: every Arena win reward player-copy field label is required.
  // v21: Arena win rewards list page size, debounce, filter, and pending labels (migration 614).
  // v22: Arena win rewards Safety Unlimited and brake on labels (migration 615).
  // v23: Cup types own win and money caps; unused Safety cap labels are no longer required (migration 616).
  return ["admin-console-chrome", "v23"] as const;
}

export function useAdminConsoleChromeQuery(enabled = true) {
  return useQuery({
    queryKey: adminConsoleChromeQueryKey(),
    enabled,
    staleTime: QueryStale.platform,
    queryFn: async (): Promise<AdminConsoleChrome> => {
      const { data } = await restClient.get<AdminConsoleChrome>("/public/admin-console-chrome");
      if (!isAdminConsoleChromeReady(data)) {
        const msg = (data?.admin_console_chrome_unavailable || "").trim();
        throw new ApiClientError(msg, {
          status: 503,
          errorKey: "admin_console_chrome_unavailable",
          apiError: msg,
        });
      }
      return data;
    },
  });
}
