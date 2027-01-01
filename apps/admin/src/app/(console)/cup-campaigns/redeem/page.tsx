"use client";

import { CupCampaignCloseoutCard } from "@/components/campaign/CupCampaignCloseoutCard";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { type OpsColumn, OpsDataTable } from "@/components/ui/ops-data-table";
import {
  CupCampaignRedeemPageSkeleton,
  OpsDataTableSkeleton,
} from "@/components/ui/shimmer-skeletons";
import type { SkipPaginationMeta } from "@/components/ui/skip-pagination";
import { Textarea } from "@/components/ui/textarea";
import { useConsoleFeatureFlagsQuery } from "@/hooks/query/useConsoleFeatureFlagsQuery";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useResetSkipOnChange } from "@/hooks/useResetSkipOnChange";
import { useUrlSkip } from "@/hooks/useUrlSkip";
import { authHeaders, restClient } from "@/lib/api";
import { formatCupInstant } from "@/lib/format-cup-instant";
import { invalidateCupCampaign } from "@/lib/invalidate";
import { parseListPageSize } from "@/lib/parse-list-page-size";
import { useAuthStore } from "@/store/auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Suspense, useState } from "react";
import { toast } from "sonner";

type Chrome = Record<string, string | undefined>;

type PassRow = {
  id: string;
  code?: string;
  title?: string;
  username?: string;
  sponsor_name?: string;
  entity_title?: string;
  used_at?: string | null;
  status?: string;
};

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

function passErrorMessage(err: unknown, chrome: Chrome | undefined): string {
  const key =
    err && typeof err === "object" && "errorKey" in err
      ? String((err as { errorKey?: string }).errorKey || "").trim()
      : "";
  if (key) return label(chrome, key);
  return "";
}

function RedeemInner() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  const flagsQuery = useConsoleFeatureFlagsQuery(token);
  const campaignOn = flagsQuery.data?.cupCampaignEnabled === true;
  const [skip, setSkip] = useUrlSkip("cup_campaign_redeem_skip");
  const [q, setQ] = useState("");
  const qDebounced = useDebouncedValue(q);
  useResetSkipOnChange(setSkip, [qDebounced]);
  const [lookup, setLookup] = useState("");
  const [reverseReason, setReverseReason] = useState("");
  const [expirePending, setExpirePending] = useState(false);
  const [reversePending, setReversePending] = useState(false);
  const chromeQuery = useQuery({
    queryKey: ["cup-campaign-chrome"],
    enabled: Boolean(token),
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<Chrome>("/public/cup-campaign-chrome");
      return data;
    },
  });
  const chrome = chromeQuery.data;
  const pageSize = parseListPageSize(chrome?.list_page_size);
  const historyQuery = useQuery({
    queryKey: ["cup-campaign-history", token ?? "", skip, pageSize, qDebounced],
    enabled: Boolean(token) && campaignOn && pageSize > 0,
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const params: Record<string, string | number> = { skip, limit: pageSize };
      if (qDebounced.trim()) params.q = qDebounced.trim();
      const { data } = await restClient.get<{ passes: PassRow[]; meta: SkipPaginationMeta }>(
        "/cup-campaigns/passes/history",
        { headers: authHeaders(token), params },
      );
      return data;
    },
  });

  if (
    !token ||
    (flagsQuery.isLoading && !flagsQuery.data) ||
    (chromeQuery.isLoading && !chromeQuery.data)
  ) {
    return <CupCampaignRedeemPageSkeleton />;
  }
  if (!campaignOn) {
    const msg = label(chrome, "campaign_off");
    return msg ? <p className="text-sm text-[var(--dama-muted)]">{msg}</p> : null;
  }
  if (
    !chrome ||
    !label(chrome, "redeem_page_title") ||
    !label(chrome, "redeem_nav") ||
    pageSize < 1
  ) {
    const msg = label(chrome, "chrome_unavailable");
    return msg ? <p className="text-sm text-[var(--dama-danger)]">{msg}</p> : null;
  }

  const columns: OpsColumn<PassRow>[] = [
    {
      id: "cup",
      header: label(chrome, "col_cup"),
      cell: (row: PassRow) => row.entity_title || "",
    },
    { id: "offer", header: label(chrome, "col_offer"), cell: (row: PassRow) => row.title || "" },
    {
      id: "player",
      header: label(chrome, "col_player"),
      cell: (row: PassRow) => row.username || "",
    },
    { id: "code", header: label(chrome, "col_code"), cell: (row: PassRow) => row.code || "" },
    {
      id: "sponsor",
      header: label(chrome, "col_sponsor"),
      cell: (row: PassRow) => row.sponsor_name || "",
    },
    {
      id: "used",
      header: label(chrome, "col_used_at"),
      cell: (row: PassRow) => formatCupInstant(row.used_at, ""),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          {label(chrome, "redeem_page_title")}
        </h1>
        {label(chrome, "redeem_page_blurb") ? (
          <p className="mt-1 text-sm text-[var(--dama-muted)]">
            {label(chrome, "redeem_page_blurb")}
          </p>
        ) : null}
      </div>
      <CupCampaignCloseoutCard
        token={token}
        chrome={chrome}
        onCodeChange={setLookup}
        onRedeemed={async () => {
          await invalidateCupCampaign(qc);
        }}
      />
      <section className="space-y-2 rounded-lg border border-[var(--dama-border)] p-4">
        <h2 className="font-semibold">{label(chrome, "lookup_title")}</h2>
        {label(chrome, "expire_action") ? (
          <Button
            variant="outline"
            disabled={!lookup.trim() || expirePending}
            isLoading={expirePending && Boolean(label(chrome, "expire_pending"))}
            pendingLabel={label(chrome, "expire_pending") || undefined}
            onClick={async () => {
              if (expirePending) return;
              setExpirePending(true);
              try {
                await restClient.post(
                  "/cup-campaigns/passes/expire",
                  { code: lookup },
                  { headers: authHeaders(token) },
                );
                const msg = label(chrome, "expire_ok");
                if (msg) toast.success(msg);
                await invalidateCupCampaign(qc);
              } catch (err) {
                const msg = passErrorMessage(err, chrome);
                if (msg) toast.error(msg);
              } finally {
                setExpirePending(false);
              }
            }}
          >
            {label(chrome, "expire_action")}
          </Button>
        ) : null}
        {label(chrome, "reverse_action") ? (
          <div className="space-y-2">
            <Field
              id="admin-reverse-reason"
              label={label(chrome, "reverse_reason_label")}
              description={label(chrome, "reverse_reason_blurb") || undefined}
              descriptionWrap
            >
              <Textarea
                id="admin-reverse-reason"
                rows={3}
                placeholder={label(chrome, "reverse_reason_placeholder")}
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
              />
            </Field>
            <Button
              variant="outline"
              disabled={!reverseReason.trim() || !lookup.trim() || reversePending}
              isLoading={reversePending && Boolean(label(chrome, "reverse_pending"))}
              pendingLabel={label(chrome, "reverse_pending") || undefined}
              onClick={async () => {
                if (!reverseReason.trim() || reversePending) return;
                setReversePending(true);
                try {
                  await restClient.post(
                    "/cup-campaigns/passes/reverse",
                    { code: lookup, reason: reverseReason },
                    { headers: authHeaders(token) },
                  );
                  const msg = label(chrome, "reverse_ok");
                  if (msg) toast.success(msg);
                  setReverseReason("");
                  await invalidateCupCampaign(qc);
                } catch (err) {
                  const msg = passErrorMessage(err, chrome);
                  if (msg) toast.error(msg);
                } finally {
                  setReversePending(false);
                }
              }}
            >
              {label(chrome, "reverse_action")}
            </Button>
          </div>
        ) : null}
      </section>
      {label(chrome, "recent_redemptions_title") ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{label(chrome, "recent_redemptions_title")}</h2>
          {label(chrome, "search_passes_placeholder") ? (
            <Field
              id="admin-redeem-search"
              label={label(chrome, "search_passes_placeholder")}
              className="w-full max-w-md"
              description={label(chrome, "search_passes_blurb") || undefined}
              descriptionWrap
            >
              <Input
                id="admin-redeem-search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={label(chrome, "search_passes_placeholder")}
                autoComplete="off"
              />
            </Field>
          ) : null}
          {historyQuery.isError ? (
            <p className="text-sm text-[var(--dama-danger)]">{label(chrome, "load_failed")}</p>
          ) : historyQuery.isLoading && !historyQuery.data ? (
            <OpsDataTableSkeleton columns={columns.length || 5} rows={6} />
          ) : (
            <OpsDataTable
              columns={columns}
              data={historyQuery.data?.passes || []}
              getRowId={(row) => row.id}
              isFetching={historyQuery.isFetching && !historyQuery.isLoading}
              meta={historyQuery.data?.meta}
              onPage={setSkip}
              empty={label(chrome, "empty_redemptions")}
            />
          )}
        </section>
      ) : null}
    </div>
  );
}

export default function CupCampaignRedeemPage() {
  return (
    <Suspense fallback={<CupCampaignRedeemPageSkeleton />}>
      <RedeemInner />
    </Suspense>
  );
}
