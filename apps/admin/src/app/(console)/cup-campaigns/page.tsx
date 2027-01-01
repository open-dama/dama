"use client";

import { AdminFilterBar } from "@/components/admin/admin-filter-bar";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { type OpsColumn, OpsDataTable } from "@/components/ui/ops-data-table";
import { OpsDataTableRowActions } from "@/components/ui/ops-data-table-row-actions";
import {
  CupCampaignsListPageSkeleton,
  OpsDataTableSkeleton,
} from "@/components/ui/shimmer-skeletons";
import type { SkipPaginationMeta } from "@/components/ui/skip-pagination";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useResetSkipOnChange } from "@/hooks/useResetSkipOnChange";
import { useUrlSkip } from "@/hooks/useUrlSkip";
import { filterAllSentinel, isFilterAll } from "@/lib/admin-filter-options";
import { authHeaders, restClient } from "@/lib/api";
import { invalidateCupCampaign } from "@/lib/invalidate";
import { parseListPageSize } from "@/lib/parse-list-page-size";
import { useAuthStore } from "@/store/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";

type Chrome = Record<string, string | undefined>;

type Campaign = {
  id?: string;
  entity_kind: string;
  entity_id: string;
  entity_title?: string;
  enabled: boolean;
  sponsor_name?: string;
  unlocked?: number;
  redeemed?: number;
  active_passes?: number;
};

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

function CupCampaignsInner() {
  const token = useAuthStore((s) => s.token);
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const kind = (params.get("kind") || "").trim();
  const id = (params.get("id") || "").trim();
  const [skip, setSkip] = useUrlSkip("cup_campaigns_skip");
  const [q, setQ] = useState("");
  const [kindFilter, setKindFilter] = useState(filterAllSentinel());
  const [enabledFilter, setEnabledFilter] = useState(filterAllSentinel());
  const [pending, setPending] = useState<{
    kind: string;
    id: string;
    action: "on" | "off" | "delete";
  } | null>(null);
  const qDebounced = useDebouncedValue(q);
  useResetSkipOnChange(setSkip, [qDebounced, kindFilter, enabledFilter]);

  useEffect(() => {
    if ((kind === "tournament" || kind === "event") && id) {
      router.replace(
        `/cup-campaigns/overview?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`,
      );
    }
  }, [kind, id, router]);

  const chromeQuery = useQuery({
    queryKey: ["cup-campaign-chrome"],
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<Chrome>("/public/cup-campaign-chrome");
      return data;
    },
  });
  const chrome = chromeQuery.data;
  const pageSize = parseListPageSize(chrome?.list_page_size);

  const query = useQuery({
    queryKey: [
      "console-cup-campaigns",
      token ?? "",
      skip,
      pageSize,
      qDebounced,
      kindFilter,
      enabledFilter,
    ],
    enabled: Boolean(token) && pageSize > 0 && !(kind && id),
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const req: Record<string, string | number> = { skip, limit: pageSize };
      if (qDebounced.trim()) req.q = qDebounced.trim();
      if (!isFilterAll(kindFilter) && (kindFilter === "event" || kindFilter === "tournament")) {
        req.kind = kindFilter;
      }
      if (!isFilterAll(enabledFilter) && enabledFilter === "on") req.enabled = "true";
      if (!isFilterAll(enabledFilter) && enabledFilter === "off") req.enabled = "false";
      const { data } = await restClient.get<{
        campaigns: Campaign[];
        chrome: Chrome;
        meta: SkipPaginationMeta;
        platform_enabled?: boolean;
      }>("/console/cup-campaigns", { headers: authHeaders(token), params: req });
      return data;
    },
  });

  const toggle = useMutation({
    mutationFn: async (row: { kind: string; id: string; enabled: boolean }) => {
      await restClient.put(
        `/cup-campaigns/${row.kind}/${row.id}/enabled`,
        { enabled: row.enabled },
        { headers: authHeaders(token) },
      );
    },
    onSuccess: async (_data, vars) => {
      setPending(null);
      await invalidateCupCampaign(qc);
      const msg = label(chrome, vars.enabled ? "campaign_turned_on" : "campaign_turned_off");
      if (msg) toast.success(msg);
    },
    onError: () => {
      const msg = label(chrome, "save_failed") || label(chrome, "load_failed");
      if (msg) toast.error(msg);
    },
  });
  const remove = useMutation({
    mutationFn: async (row: { kind: string; id: string }) => {
      await restClient.delete(`/cup-campaigns/${row.kind}/${row.id}/manage`, {
        headers: authHeaders(token),
      });
    },
    onSuccess: async () => {
      setPending(null);
      await invalidateCupCampaign(qc);
      const msg = label(chrome, "campaign_deleted");
      if (msg) toast.success(msg);
    },
    onError: (err: unknown) => {
      const key =
        err && typeof err === "object" && "errorKey" in err
          ? String((err as { errorKey?: string }).errorKey || "")
          : "";
      const msg =
        label(chrome, key) || label(chrome, "save_failed") || label(chrome, "load_failed");
      if (msg) toast.error(msg);
    },
  });

  if (kind && id) return <CupCampaignsListPageSkeleton />;
  if (
    (chromeQuery.isLoading && !chromeQuery.data) ||
    (query.isLoading && !query.data) ||
    (pageSize < 1 && !chromeQuery.isFetched)
  ) {
    return <CupCampaignsListPageSkeleton />;
  }
  if (pageSize < 1 || (!label(chrome, "list_nav") && !label(chrome, "admin_nav"))) {
    const msg = label(chrome, "chrome_unavailable");
    return msg ? <p className="text-sm text-[var(--dama-danger)]">{msg}</p> : null;
  }
  if (chromeQuery.isError || query.isError) {
    const msg = label(chrome, "load_failed");
    return msg ? <p className="text-sm text-[var(--dama-danger)]">{msg}</p> : null;
  }
  if (query.data?.platform_enabled !== true) {
    const msg = label(chrome, "campaign_off");
    return msg ? <p className="text-sm text-[var(--dama-muted)]">{msg}</p> : null;
  }

  const actionsLabel = label(chrome, "row_actions_label");
  const openPage = (row: Campaign, page: "overview" | "setup" | "social") => {
    router.push(
      `/cup-campaigns/${page}?kind=${encodeURIComponent(row.entity_kind)}&id=${encodeURIComponent(row.entity_id)}`,
    );
  };

  const columns: OpsColumn<Campaign>[] = [
    {
      id: "cup",
      header: label(chrome, "col_cup"),
      cell: (row: Campaign) => (row.entity_title || "").trim(),
    },
    {
      id: "kind",
      header: label(chrome, "col_kind"),
      cell: (row: Campaign) =>
        row.entity_kind === "tournament"
          ? label(chrome, "entity_kind_tournament")
          : row.entity_kind === "event"
            ? label(chrome, "entity_kind_event")
            : "",
    },
    {
      id: "sponsor",
      header: label(chrome, "col_sponsor"),
      cell: (row: Campaign) => row.sponsor_name || "",
    },
    {
      id: "status",
      header: label(chrome, "col_status"),
      cell: (row: Campaign) =>
        row.enabled ? label(chrome, "setup_enabled") : label(chrome, "filter_off"),
    },
    {
      id: "unlocked",
      header: label(chrome, "col_unlocked"),
      cell: (row: Campaign) => (typeof row.unlocked === "number" ? String(row.unlocked) : ""),
    },
    {
      id: "redeemed",
      header: label(chrome, "col_redeemed"),
      cell: (row: Campaign) => (typeof row.redeemed === "number" ? String(row.redeemed) : ""),
    },
    {
      id: "actions",
      header: actionsLabel,
      className: "w-12 text-right",
      cell: (row: Campaign) => (
        <OpsDataTableRowActions
          triggerLabel={actionsLabel}
          actions={[
            {
              id: "view",
              label: label(chrome, "view_action"),
              onSelect: () => openPage(row, "overview"),
            },
            {
              id: "edit",
              label: label(chrome, "edit_action"),
              onSelect: () => openPage(row, "setup"),
            },
            ...(label(chrome, "social_nav")
              ? [
                  {
                    id: "social",
                    label: label(chrome, "social_nav"),
                    onSelect: () => openPage(row, "social"),
                  },
                ]
              : []),
            row.enabled
              ? {
                  id: "off",
                  label: label(chrome, "turn_off_action"),
                  onSelect: () =>
                    setPending({ kind: row.entity_kind, id: row.entity_id, action: "off" }),
                }
              : {
                  id: "on",
                  label: label(chrome, "turn_on_action"),
                  onSelect: () =>
                    setPending({ kind: row.entity_kind, id: row.entity_id, action: "on" }),
                },
            {
              id: "delete",
              label: label(chrome, "delete_campaign_action"),
              destructive: true,
              onSelect: () =>
                setPending({ kind: row.entity_kind, id: row.entity_id, action: "delete" }),
            },
          ]}
        />
      ),
    },
  ];

  const confirmCopy =
    pending?.action === "delete"
      ? label(chrome, "delete_campaign_confirm")
      : pending?.action === "on"
        ? label(chrome, "turn_on_confirm")
        : pending?.action === "off"
          ? label(chrome, "turn_off_confirm")
          : "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          {label(chrome, "list_nav") || label(chrome, "admin_nav")}
        </h1>
        {label(chrome, "host_campaigns_blurb") ? (
          <p className="mt-1 text-sm text-[var(--dama-muted)]">
            {label(chrome, "host_campaigns_blurb")}
          </p>
        ) : null}
      </div>
      <AdminFilterBar
        filters={[
          {
            kind: "search",
            id: "cup-campaign-search",
            label: label(chrome, "search_placeholder"),
            description: label(chrome, "search_blurb") || undefined,
            descriptionWrap: true,
            placeholder: label(chrome, "search_placeholder"),
            value: q,
            onChange: setQ,
          },
          {
            kind: "select",
            id: "cup-campaign-kind",
            label: label(chrome, "col_kind"),
            description: label(chrome, "col_kind_blurb") || undefined,
            descriptionWrap: true,
            value: kindFilter,
            onChange: setKindFilter,
            allLabel: label(chrome, "filter_kind_all"),
            options: [
              { value: "tournament", label: label(chrome, "entity_kind_tournament") },
              { value: "event", label: label(chrome, "entity_kind_event") },
            ].filter((opt) => opt.label),
          },
          {
            kind: "select",
            id: "cup-campaign-enabled",
            label: label(chrome, "col_status"),
            description: label(chrome, "col_status_blurb") || undefined,
            descriptionWrap: true,
            value: enabledFilter,
            onChange: setEnabledFilter,
            allLabel: label(chrome, "filter_all"),
            options: [
              { value: "on", label: label(chrome, "filter_on") },
              { value: "off", label: label(chrome, "filter_off") },
            ].filter((opt) => opt.label),
          },
        ]}
      />
      {query.isLoading && !query.data ? (
        <OpsDataTableSkeleton columns={columns.length || 7} rows={8} />
      ) : (
        <OpsDataTable
          columns={columns}
          data={query.data?.campaigns || []}
          getRowId={(row) => `${row.entity_kind}-${row.entity_id}`}
          isFetching={query.isFetching && !query.isLoading}
          meta={query.data?.meta}
          onPage={setSkip}
          empty={label(chrome, "empty_campaigns")}
        />
      )}
      <ConfirmDialog
        open={Boolean(pending)}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={
          pending?.action === "delete"
            ? label(chrome, "delete_campaign_action")
            : pending?.action === "on"
              ? label(chrome, "turn_on_action")
              : label(chrome, "turn_off_action")
        }
        description={confirmCopy}
        cancelLabel={label(chrome, "cancel_action")}
        confirmLabel={
          pending?.action === "delete"
            ? label(chrome, "delete_campaign_action")
            : pending?.action === "on"
              ? label(chrome, "turn_on_action")
              : label(chrome, "turn_off_action")
        }
        pendingLabel={
          pending?.action === "delete"
            ? label(chrome, "delete_pending") || undefined
            : pending?.action === "on"
              ? label(chrome, "turn_on_pending") || undefined
              : label(chrome, "turn_off_pending") || undefined
        }
        isPending={toggle.isPending || remove.isPending}
        destructive={pending?.action === "delete"}
        onConfirm={() => {
          if (!pending) return;
          if (pending.action === "delete") {
            remove.mutate({ kind: pending.kind, id: pending.id });
            return;
          }
          toggle.mutate({ kind: pending.kind, id: pending.id, enabled: pending.action === "on" });
        }}
      />
    </div>
  );
}

export default function CupCampaignsPage() {
  return (
    <Suspense fallback={<CupCampaignsListPageSkeleton />}>
      <CupCampaignsInner />
    </Suspense>
  );
}
