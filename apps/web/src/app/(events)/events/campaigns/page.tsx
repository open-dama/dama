"use client";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { type OpsColumn, OpsDataTable } from "@/components/ui/ops-data-table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  OpsDataTableSkeleton,
  SearchableListPageSkeleton,
} from "@/components/ui/shimmer-skeletons";
import type { SkipPaginationMeta } from "@/components/ui/skip-pagination";
import { useClientNavFullQuery } from "@/hooks/query/useClientNavFullQuery";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useResetSkipOnChange } from "@/hooks/useResetSkipOnChange";
import { useUrlSkip } from "@/hooks/useUrlSkip";
import { authHeaders, restClient } from "@/lib/api";
import { hostCampaignWorkspaceHref } from "@/lib/cup-campaign-href";
import { parseListPageSize } from "@/lib/parse-list-page-size";
import { useAuthStore } from "@/store/auth";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Suspense, useState } from "react";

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
  const [skip, setSkip] = useUrlSkip("host_campaigns_skip");
  const [q, setQ] = useState("");
  const [enabledFilter, setEnabledFilter] = useState("all");
  const qDebounced = useDebouncedValue(q);
  useResetSkipOnChange(setSkip, [qDebounced, enabledFilter]);
  const chromeQuery = useQuery({
    queryKey: ["cup-campaign-chrome"],
    queryFn: async () => {
      const { data } = await restClient.get<Chrome>("/public/cup-campaign-chrome");
      return data;
    },
  });
  const navQuery = useClientNavFullQuery(Boolean(token));
  const chrome = chromeQuery.data;
  const pageSize = parseListPageSize(chrome?.list_page_size);
  const pageTitle = label(chrome, "campaigns_nav") || label(chrome, "host_campaigns_title");
  const redeemHref = (
    (navQuery.data?.events ?? []).find((link) => (link.route_key || "").trim() === "events_redeem")
      ?.href || ""
  ).trim();
  const campaignsHref = (
    (navQuery.data?.events ?? []).find(
      (link) => (link.route_key || "").trim() === "events_campaigns",
    )?.href || ""
  ).trim();
  const redeemLabel = label(chrome, "redeem_nav");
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

  if (
    !token ||
    chromeQuery.isLoading ||
    navQuery.isLoading ||
    query.isLoading ||
    (pageSize < 1 && !chromeQuery.isFetched)
  ) {
    return <SearchableListPageSkeleton columns={6} showCreateCta showStatusFilter />;
  }
  if (pageSize < 1) {
    const msg = label(chrome, "chrome_unavailable") || label(chrome, "unavailable");
    return msg ? <p className="text-sm text-[var(--dama-danger)]">{msg}</p> : null;
  }
  if (chromeQuery.isError || query.isError) {
    const msg = label(chrome, "load_failed") || label(chrome, "unavailable");
    return msg ? <p className="text-sm text-[var(--dama-danger)]">{msg}</p> : null;
  }
  if (query.data?.platform_enabled !== true) {
    const msg = label(chrome, "campaign_off") || label(chrome, "unavailable");
    return msg ? <p className="text-sm text-[var(--dama-muted)]">{msg}</p> : null;
  }
  if (!pageTitle) {
    const msg = label(chrome, "chrome_unavailable") || label(chrome, "unavailable");
    return msg ? <p className="text-sm text-[var(--dama-danger)]">{msg}</p> : null;
  }

  const columns: OpsColumn<Campaign>[] = [
    {
      id: "cup",
      header: label(chrome, "col_cup"),
      cell: (row: Campaign) => row.entity_title || row.entity_id,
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
      header: label(chrome, "col_open") || label(chrome, "open_campaign"),
      cell: (row: Campaign) => {
        const href = hostCampaignWorkspaceHref(campaignsHref, row.entity_kind, row.entity_id);
        if (!href || !label(chrome, "open_campaign")) return "";
        return (
          <Link className="text-[var(--dama-gold)] underline" href={href}>
            {label(chrome, "open_campaign")}
          </Link>
        );
      },
    },
  ];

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
        {redeemLabel && redeemHref ? (
          <Button asChild variant="outline" size="sm">
            <Link href={redeemHref}>{redeemLabel}</Link>
          </Button>
        ) : null}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        {label(chrome, "search_placeholder") ? (
          <Field
            id="host-campaigns-search"
            label={label(chrome, "search_placeholder")}
            className="w-full max-w-md"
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
      {query.isFetching && !query.data ? (
        <OpsDataTableSkeleton columns={columns.length || 6} rows={8} />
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

export default function EventsCampaignsPage() {
  return (
    <Suspense fallback={<SearchableListPageSkeleton columns={6} showCreateCta showStatusFilter />}>
      <CampaignsInner />
    </Suspense>
  );
}
