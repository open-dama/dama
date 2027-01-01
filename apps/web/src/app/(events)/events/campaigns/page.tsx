"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { type OpsColumn, OpsDataTable } from "@/components/ui/ops-data-table";
import { OpsDataTableRowActions } from "@/components/ui/ops-data-table-row-actions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CupCampaignsListPageSkeleton,
  OpsDataTableSkeleton,
} from "@/components/ui/shimmer-skeletons";
import type { SkipPaginationMeta } from "@/components/ui/skip-pagination";
import { useClientNavFullQuery } from "@/hooks/query/useClientNavFullQuery";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useResetSkipOnChange } from "@/hooks/useResetSkipOnChange";
import { useUrlSkip } from "@/hooks/useUrlSkip";
import { authHeaders, restClient } from "@/lib/api";
import { findClientNavHref, hostCampaignWorkspaceHref } from "@/lib/cup-campaign-href";
import { invalidateCupCampaign } from "@/lib/invalidate";
import { parseListPageSize } from "@/lib/parse-list-page-size";
import { useAuthStore } from "@/store/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";

type Chrome = Record<string, string | undefined>;

type Campaign = {
  entity_kind: string;
  entity_id: string;
  entity_title?: string;
  campaign_id?: string;
  enabled?: boolean;
  sponsor_name?: string;
  unlocked?: number;
  redeemed?: number;
};

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

function CampaignsInner() {
  const token = useAuthStore((s) => s.token);
  const router = useRouter();
  const qc = useQueryClient();
  const [skip, setSkip] = useUrlSkip("host_campaigns_skip");
  const [q, setQ] = useState("");
  const [enabledFilter, setEnabledFilter] = useState("all");
  const [pending, setPending] = useState<{
    kind: string;
    id: string;
    action: "on" | "off" | "delete";
  } | null>(null);
  const qDebounced = useDebouncedValue(q);
  useResetSkipOnChange(setSkip, [qDebounced, enabledFilter]);
  const chromeQuery = useQuery({
    queryKey: ["cup-campaign-chrome"],
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<Chrome>("/public/cup-campaign-chrome");
      return data;
    },
  });
  const navQuery = useClientNavFullQuery(Boolean(token));
  const chrome = chromeQuery.data;
  const pageSize = parseListPageSize(chrome?.list_page_size);
  const pageTitle = label(chrome, "list_nav") || label(chrome, "campaigns_nav");
  const campaignsHref = findClientNavHref(navQuery.data?.events, "events_campaigns");
  const query = useQuery({
    queryKey: ["cup-campaign-mine", token ?? "", skip, pageSize, qDebounced, enabledFilter],
    enabled: Boolean(token) && pageSize > 0,
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const params: Record<string, string | number> = { skip, limit: pageSize };
      if (qDebounced.trim()) params.q = qDebounced.trim();
      if (enabledFilter === "on") params.enabled = "true";
      if (enabledFilter === "off") params.enabled = "false";
      const { data } = await restClient.get<{
        campaigns: Campaign[];
        chrome: Chrome;
        meta: SkipPaginationMeta;
        platform_enabled?: boolean;
      }>("/cup-campaigns/mine", { headers: authHeaders(token), params });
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

  if (
    !token ||
    (chromeQuery.isLoading && !chromeQuery.data) ||
    (navQuery.isLoading && !navQuery.data) ||
    (query.isLoading && !query.data) ||
    (pageSize < 1 && !chromeQuery.isFetched)
  ) {
    return <CupCampaignsListPageSkeleton />;
  }
  if (pageSize < 1) {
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
  if (!pageTitle) {
    const msg = label(chrome, "chrome_unavailable");
    return msg ? <p className="text-sm text-[var(--dama-danger)]">{msg}</p> : null;
  }

  const actionsLabel = label(chrome, "row_actions_label");
  const openPage = (row: Campaign, page: "overview" | "setup" | "social") => {
    const href = hostCampaignWorkspaceHref(campaignsHref, row.entity_kind, row.entity_id, page);
    if (href) router.push(href);
  };

  const columns: OpsColumn<Campaign>[] = [
    {
      id: "cup",
      header: label(chrome, "col_cup"),
      cell: (row: Campaign) => (row.entity_title || "").trim(),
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{pageTitle}</h1>
          {label(chrome, "host_campaigns_blurb") ? (
            <p className="mt-1 text-sm text-[var(--dama-muted)]">
              {label(chrome, "host_campaigns_blurb")}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        {label(chrome, "search_placeholder") ? (
          <Field
            id="host-campaigns-search"
            label={label(chrome, "search_placeholder")}
            className="w-full max-w-md"
            description={label(chrome, "search_blurb") || undefined}
          >
            <Input
              id="host-campaigns-search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={label(chrome, "search_placeholder")}
              autoComplete="off"
            />
          </Field>
        ) : null}
        {label(chrome, "col_status") &&
        label(chrome, "filter_all") &&
        label(chrome, "filter_on") &&
        label(chrome, "filter_off") ? (
          <Field
            id="host-campaigns-status"
            label={label(chrome, "col_status")}
            className="w-full sm:w-48"
            description={label(chrome, "col_status_blurb") || undefined}
          >
            <Select value={enabledFilter} onValueChange={setEnabledFilter}>
              <SelectTrigger id="host-campaigns-status">
                <SelectValue placeholder={label(chrome, "col_status")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{label(chrome, "filter_all")}</SelectItem>
                <SelectItem value="on">{label(chrome, "filter_on")}</SelectItem>
                <SelectItem value="off">{label(chrome, "filter_off")}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        ) : null}
      </div>
      {query.isLoading && !query.data ? (
        <OpsDataTableSkeleton columns={columns.length || 6} rows={8} />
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

export default function EventsCampaignsPage() {
  return (
    <Suspense fallback={<CupCampaignsListPageSkeleton />}>
      <CampaignsInner />
    </Suspense>
  );
}
