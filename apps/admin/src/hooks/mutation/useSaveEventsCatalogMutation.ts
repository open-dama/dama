import { eventsAdminChromeQueryKey } from "@/hooks/query/useEventsAdminChromeQuery";
import { eventsCatalogQueryKey } from "@/hooks/query/useEventsCatalogQuery";
import { restClient } from "@/lib/api";
import { eventsAdminChromeApiToast } from "@/lib/api-toast-message";
import type { EventsAdminChrome } from "@/types/events-admin-chrome";
import type { EventsCatalogConfig } from "@/types/events-catalog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export function useSaveEventsCatalogMutation(token: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: EventsCatalogConfig) => {
      const { data } = await restClient.put<EventsCatalogConfig>(
        "/console/events/catalog",
        payload,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return data;
    },
    onSuccess: (payload) => {
      qc.setQueryData(eventsCatalogQueryKey(token), payload);
      void qc.invalidateQueries({ queryKey: ["console-events-catalog"] });
      const chrome = qc.getQueryData<Required<EventsAdminChrome>>(eventsAdminChromeQueryKey());
      const msg = (chrome?.toast_saved || "").trim();
      if (msg) toast.success(msg);
    },
    onError: (err) => {
      const chrome = qc.getQueryData<Required<EventsAdminChrome>>(eventsAdminChromeQueryKey());
      const msg = eventsAdminChromeApiToast(
        err,
        chrome ?? null,
        (chrome?.toast_save_failed || "").trim(),
        [
          "err_min_players_required",
          "err_format_label_required",
          "err_format_enabled_required",
          "err_report_reason_label_required",
          "err_join_code_length",
          "err_public_host_fee_multiplier",
          "err_entry_fee_commission",
          "err_swiss_rounds_required",
          "err_groups_knockout_size",
          "err_groups_knockout_advance",
          "err_host_fee_dual_required",
          "err_catalog_invalid",
          "err_unlimited_arena_only",
        ],
      );
      if (msg) toast.error(msg);
    },
  });
}
