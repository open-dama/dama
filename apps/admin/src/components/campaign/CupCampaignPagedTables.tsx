"use client";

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
import { OpsDataTableSkeleton } from "@/components/ui/shimmer-skeletons";
import type { SkipPaginationMeta } from "@/components/ui/skip-pagination";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useResetSkipOnChange } from "@/hooks/useResetSkipOnChange";
import { useUrlSkip } from "@/hooks/useUrlSkip";
import { authHeaders, restClient } from "@/lib/api";
import { parseListPageSize } from "@/lib/parse-list-page-size";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

type Chrome = Record<string, string | undefined>;

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

function statusLabel(chrome: Chrome | undefined, status: string | undefined): string {
  const raw = (status || "").trim();
  if (raw === "used") return label(chrome, "pass_used");
  if (raw === "expired") return label(chrome, "pass_expired");
  if (raw === "active") return label(chrome, "pass_active");
  return "";
}

type PassRow = {
  id: string;
  code?: string;
  status?: string;
  title?: string;
  username?: string;
  used_at?: string | null;
};

type MemberRow = {
  user_id: string;
  username?: string;
  wins?: number;
  points_balance?: number;
};

type InviteRow = {
  inviter_id?: string;
  invitee_id?: string;
  inviter_username?: string;
  invitee_username?: string;
};

type LedgerRow = {
  user_id?: string;
  username?: string;
  source?: string;
  points?: number;
};

export function CupCampaignPagedTables({
  token,
  chrome,
  entityKind,
  entityId,
  mode,
}: {
  token?: string | null;
  chrome: Chrome;
  entityKind: "event" | "tournament";
  entityId: string;
  mode: "passes" | "report";
}) {
  const pageSize = parseListPageSize(chrome.list_page_size);
  const [passSkip, setPassSkip] = useUrlSkip("cup_campaign_passes_skip");
  const [memberSkip, setMemberSkip] = useUrlSkip("cup_campaign_members_skip");
  const [inviteSkip, setInviteSkip] = useUrlSkip("cup_campaign_invites_skip");
  const [ledgerSkip, setLedgerSkip] = useUrlSkip("cup_campaign_ledger_skip");
  const [passQ, setPassQ] = useState("");
  const [passStatus, setPassStatus] = useState("all");
  const passQDebounced = useDebouncedValue(passQ);
  useResetSkipOnChange(setPassSkip, [passQDebounced, passStatus]);

  const passesQuery = useQuery({
    queryKey: [
      "cup-campaign-passes-paged",
      token,
      entityKind,
      entityId,
      passSkip,
      pageSize,
      passQDebounced,
      passStatus,
    ],
    enabled: Boolean(token) && pageSize > 0 && mode === "passes",
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const params: Record<string, string | number> = { skip: passSkip, limit: pageSize };
      if (passQDebounced.trim()) params.q = passQDebounced.trim();
      if (passStatus === "active" || passStatus === "used" || passStatus === "expired") {
        params.status = passStatus;
      }
      const { data } = await restClient.get<{ passes: PassRow[]; meta: SkipPaginationMeta }>(
        `/cup-campaigns/${entityKind}/${entityId}/passes`,
        { headers: authHeaders(token), params },
      );
      return data;
    },
  });

  const membersQuery = useQuery({
    queryKey: ["cup-campaign-members-paged", token, entityKind, entityId, memberSkip, pageSize],
    enabled: Boolean(token) && pageSize > 0 && mode === "report",
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<{ members: MemberRow[]; meta: SkipPaginationMeta }>(
        `/cup-campaigns/${entityKind}/${entityId}/members`,
        { headers: authHeaders(token), params: { skip: memberSkip, limit: pageSize } },
      );
      return data;
    },
  });

  const invitesQuery = useQuery({
    queryKey: ["cup-campaign-invites-paged", token, entityKind, entityId, inviteSkip, pageSize],
    enabled: Boolean(token) && pageSize > 0 && mode === "report",
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<{ invites: InviteRow[]; meta: SkipPaginationMeta }>(
        `/cup-campaigns/${entityKind}/${entityId}/invites`,
        { headers: authHeaders(token), params: { skip: inviteSkip, limit: pageSize } },
      );
      return data;
    },
  });

  const ledgerQuery = useQuery({
    queryKey: ["cup-campaign-ledger-paged", token, entityKind, entityId, ledgerSkip, pageSize],
    enabled: Boolean(token) && pageSize > 0 && mode === "report",
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<{ ledger: LedgerRow[]; meta: SkipPaginationMeta }>(
        `/cup-campaigns/${entityKind}/${entityId}/ledger`,
        { headers: authHeaders(token), params: { skip: ledgerSkip, limit: pageSize } },
      );
      return data;
    },
  });

  if (pageSize < 1) return null;

  if (mode === "passes") {
    const columns: OpsColumn<PassRow>[] = [
      { id: "offer", header: label(chrome, "col_offer"), cell: (row: PassRow) => row.title || "" },
      {
        id: "player",
        header: label(chrome, "col_player"),
        cell: (row: PassRow) => row.username || "",
      },
      { id: "code", header: label(chrome, "col_code"), cell: (row: PassRow) => row.code || "" },
      {
        id: "status",
        header: label(chrome, "col_status"),
        cell: (row: PassRow) => statusLabel(chrome, row.status),
      },
    ];
    if (passesQuery.isLoading && !passesQuery.data)
      return <OpsDataTableSkeleton columns={columns.length || 4} rows={6} />;
    if (passesQuery.isError) {
      const msg = label(chrome, "load_failed");
      return msg ? <p className="text-sm text-[var(--dama-danger)]">{msg}</p> : null;
    }
    return (
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          {label(chrome, "search_passes_placeholder") ? (
            <Field
              id="cup-campaign-pass-search"
              label={label(chrome, "search_passes_placeholder")}
              className="w-full max-w-md"
              description={label(chrome, "search_passes_blurb") || undefined}
              descriptionWrap
            >
              <Input
                id="cup-campaign-pass-search"
                value={passQ}
                onChange={(e) => setPassQ(e.target.value)}
                placeholder={label(chrome, "search_passes_placeholder")}
                autoComplete="off"
              />
            </Field>
          ) : null}
          {label(chrome, "col_status") &&
          label(chrome, "filter_status_all") &&
          label(chrome, "pass_active") &&
          label(chrome, "pass_used") &&
          label(chrome, "pass_expired") ? (
            <Field
              id="cup-campaign-pass-status"
              label={label(chrome, "col_status")}
              className="w-full sm:w-48"
              description={label(chrome, "col_status_blurb") || undefined}
              descriptionWrap
            >
              <Select value={passStatus} onValueChange={setPassStatus}>
                <SelectTrigger id="cup-campaign-pass-status">
                  <SelectValue placeholder={label(chrome, "col_status")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{label(chrome, "filter_status_all")}</SelectItem>
                  <SelectItem value="active">{label(chrome, "pass_active")}</SelectItem>
                  <SelectItem value="used">{label(chrome, "pass_used")}</SelectItem>
                  <SelectItem value="expired">{label(chrome, "pass_expired")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          ) : null}
        </div>
        <OpsDataTable
          columns={columns}
          data={passesQuery.data?.passes || []}
          getRowId={(row) => row.id}
          isFetching={passesQuery.isFetching && !passesQuery.isLoading}
          meta={passesQuery.data?.meta}
          onPage={setPassSkip}
          empty={label(chrome, "empty_passes")}
        />
      </div>
    );
  }

  const memberCols: OpsColumn<MemberRow>[] = [
    {
      id: "player",
      header: label(chrome, "col_player"),
      cell: (row: MemberRow) => row.username || "",
    },
    {
      id: "wins",
      header: label(chrome, "col_wins"),
      cell: (row: MemberRow) => (typeof row.wins === "number" ? String(row.wins) : ""),
    },
    {
      id: "points",
      header: label(chrome, "col_points"),
      cell: (row: MemberRow) =>
        typeof row.points_balance === "number" ? String(row.points_balance) : "",
    },
  ];

  const inviteCols: OpsColumn<InviteRow>[] = [
    {
      id: "inviter",
      header: label(chrome, "col_inviter"),
      cell: (row: InviteRow) => row.inviter_username || "",
    },
    {
      id: "invitee",
      header: label(chrome, "col_invitee"),
      cell: (row: InviteRow) => row.invitee_username || "",
    },
  ];

  const ledgerCols: OpsColumn<LedgerRow>[] = [
    {
      id: "player",
      header: label(chrome, "col_player"),
      cell: (row: LedgerRow) => row.username || "",
    },
    {
      id: "source",
      header: label(chrome, "col_source"),
      cell: (row: LedgerRow) => row.source || "",
    },
    {
      id: "points",
      header: label(chrome, "col_points"),
      cell: (row: LedgerRow) => (typeof row.points === "number" ? String(row.points) : ""),
    },
  ];

  return (
    <div className="space-y-6">
      {label(chrome, "members_title") ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{label(chrome, "members_title")}</h2>
          {membersQuery.isLoading && !membersQuery.data ? (
            <OpsDataTableSkeleton columns={memberCols.length || 3} rows={6} />
          ) : membersQuery.isError ? (
            <p className="text-sm text-[var(--dama-danger)]">{label(chrome, "load_failed")}</p>
          ) : (
            <OpsDataTable
              columns={memberCols}
              data={membersQuery.data?.members || []}
              getRowId={(row) => row.user_id}
              isFetching={membersQuery.isFetching && !membersQuery.isLoading}
              meta={membersQuery.data?.meta}
              onPage={setMemberSkip}
              empty={label(chrome, "empty_members")}
            />
          )}
        </section>
      ) : null}
      {label(chrome, "invites_title") ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{label(chrome, "invites_title")}</h2>
          {invitesQuery.isLoading && !invitesQuery.data ? (
            <OpsDataTableSkeleton columns={inviteCols.length || 2} rows={6} />
          ) : invitesQuery.isError ? (
            <p className="text-sm text-[var(--dama-danger)]">{label(chrome, "load_failed")}</p>
          ) : (
            <OpsDataTable
              columns={inviteCols}
              data={invitesQuery.data?.invites || []}
              getRowId={(row) => `${row.inviter_id || ""}-${row.invitee_id || ""}`}
              isFetching={invitesQuery.isFetching && !invitesQuery.isLoading}
              meta={invitesQuery.data?.meta}
              onPage={setInviteSkip}
              empty={label(chrome, "empty_invites")}
            />
          )}
        </section>
      ) : null}
      {label(chrome, "ledger_title") ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{label(chrome, "ledger_title")}</h2>
          {ledgerQuery.isLoading && !ledgerQuery.data ? (
            <OpsDataTableSkeleton columns={ledgerCols.length || 3} rows={6} />
          ) : ledgerQuery.isError ? (
            <p className="text-sm text-[var(--dama-danger)]">{label(chrome, "load_failed")}</p>
          ) : (
            <OpsDataTable
              columns={ledgerCols}
              data={ledgerQuery.data?.ledger || []}
              getRowId={(row) => `${row.user_id || ""}-${row.source || ""}-${row.points || 0}`}
              isFetching={ledgerQuery.isFetching && !ledgerQuery.isLoading}
              meta={ledgerQuery.data?.meta}
              onPage={setLedgerSkip}
              empty={label(chrome, "empty_ledger")}
            />
          )}
        </section>
      ) : null}
    </div>
  );
}
