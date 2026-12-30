"use client";

import { AdminFilterBar } from "@/components/admin/admin-filter-bar";
import { CupCampaignWorkspace } from "@/components/campaign/CupCampaignWorkspace";
import { Button } from "@/components/ui/button";
import { type OpsColumn, OpsDataTable } from "@/components/ui/ops-data-table";
import {
  CupCampaignWorkspaceSkeleton,
  CupCampaignsListPageSkeleton,
  OpsDataTableSkeleton,
} from "@/components/ui/shimmer-skeletons";
import type { SkipPaginationMeta } from "@/components/ui/skip-pagination";
import { useConsoleNavQuery } from "@/hooks/query/useConsoleNavQuery";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useResetSkipOnChange } from "@/hooks/useResetSkipOnChange";
import { useUrlSkip } from "@/hooks/useUrlSkip";
import { filterAllSentinel, isFilterAll } from "@/lib/admin-filter-options";
import { authHeaders, restClient } from "@/lib/api";
import { parseListPageSize } from "@/lib/parse-list-page-size";
import { useAuthStore } from "@/store/auth";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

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

function consoleHrefById(
  nav: { sections?: { items?: { id?: string; href?: string }[] }[] } | undefined,
  id: string,
): string {
  for (const section of nav?.sections ?? []) {
    for (const item of section.items ?? []) {
      if ((item.id || "").trim() === id) return (item.href || "").trim();
    }
  }
  return "";
}

function CupCampaignsInner() {
  const token = useAuthStore((s) => s.token);
  const params = useSearchParams();
  const kind = (params.get("kind") || "").trim();
  const id = (params.get("id") || "").trim();
  const [skip, setSkip] = useUrlSkip("cup_campaigns_skip");
  const [q, setQ] = useState("");
  const [kindFilter, setKindFilter] = useState(filterAllSentinel());
  const [enabledFilter, setEnabledFilter] = useState(filterAllSentinel());
  const qDebounced = useDebouncedValue(q);
  useResetSkipOnChange(setSkip, [qDebounced, kindFilter, enabledFilter]);

  const chromeQuery = useQuery({
    queryKey: ["cup-campaign-chrome"],
    queryFn: async () => {
      const { data } = await restClient.get<Chrome>("/public/cup-campaign-chrome");
      return data;
    },
  });
  const chrome = chromeQuery.data;
  const pageSize = parseListPageSize(chrome?.list_page_size);
  const navQuery = useConsoleNavQuery(Boolean(token));
  const redeemHref = consoleHrefById(navQuery.data, "cup-campaigns-redeem");
  const listHref = consoleHrefById(navQuery.data, "cup-campaigns");
  const redeemLabel = label(chrome, "redeem_nav");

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

  const entityKind = kind === "tournament" || kind === "event" ? kind : null;
  if (entityKind && id && token) {
    if (chromeQuery.isLoading) return <CupCampaignWorkspaceSkeleton />;
    return (
      <div className="space-y-4">
        {label(chrome, "admin_nav") && listHref ? (
          <Link className="text-sm text-[var(--dama-gold)] underline" href={listHref}>
            {label(chrome, "admin_nav")}
          </Link>
        ) : null}
        <CupCampaignWorkspace
          token={token}
          entityKind={entityKind}
          entityId={id}
          redeemHref={redeemHref}
        />
      </div>
    );
  }

  if (chromeQuery.isLoading || query.isLoading || (pageSize < 1 && !chromeQuery.isFetched)) {
    return <CupCampaignsListPageSkeleton />;
  }
  if (pageSize < 1 || !label(chrome, "admin_nav")) {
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
      id: "open",
      header: label(chrome, "col_open"),
      cell: (row: Campaign) =>
        listHref ? (
          <Link
            className="text-[var(--dama-gold)] underline"
            href={`${listHref}?kind=${encodeURIComponent(row.entity_kind)}&id=${encodeURIComponent(row.entity_id)}`}
          >
            {label(chrome, "open_campaign")}
          </Link>
        ) : (
          ""
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{label(chrome, "admin_nav")}</h1>
          {label(chrome, "host_campaigns_blurb") ? (
            <p className="mt-1 text-sm text-[var(--dama-muted)]">
              {label(chrome, "host_campaigns_blurb")}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {redeemLabel && redeemHref ? (
            <Button asChild variant="outline" size="sm">
              <Link href={redeemHref}>{redeemLabel}</Link>
            </Button>
          ) : null}
          {consoleHrefById(navQuery.data, "cup-campaigns-settings") &&
          label(chrome, "settings_page_title") ? (
            <Button asChild variant="outline" size="sm">
              <Link href={consoleHrefById(navQuery.data, "cup-campaigns-settings")}>
                {label(chrome, "settings_page_title")}
              </Link>
            </Button>
          ) : null}
          {consoleHrefById(navQuery.data, "feature-flags") && label(chrome, "flags_open_action") ? (
            <Button asChild variant="outline" size="sm">
              <Link href={consoleHrefById(navQuery.data, "feature-flags")}>
                {label(chrome, "flags_open_action")}
              </Link>
            </Button>
          ) : null}
        </div>
      </div>
      {label(chrome, "flags_settings_blurb") ? (
        <p className="text-sm text-[var(--dama-muted)]">{label(chrome, "flags_settings_blurb")}</p>
      ) : null}
      <AdminFilterBar
        filters={[
          {
            kind: "search",
            id: "cup-campaign-search",
            label: label(chrome, "search_placeholder"),
            placeholder: label(chrome, "search_placeholder"),
            value: q,
            onChange: setQ,
          },
          {
            kind: "select",
            id: "cup-campaign-kind",
            label: label(chrome, "col_kind"),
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
      {query.isFetching && !query.data ? (
        <OpsDataTableSkeleton columns={columns.length || 7} rows={8} />
      ) : (
        <OpsDataTable
          columns={columns}
          data={query.data?.campaigns || []}
          getRowId={(row) => `${row.entity_kind}-${row.entity_id}`}
          isFetching={query.isFetching}
          meta={query.data?.meta}
          onPage={setSkip}
          empty={label(chrome, "empty_campaigns")}
        />
      )}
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
