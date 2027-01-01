"use client";

import {
  type CupCampaignOpsPageId,
  CupCampaignWorkspace,
} from "@/components/campaign/CupCampaignWorkspace";
import { HostDoorCard } from "@/components/campaign/HostDoorCard";
import { Field } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CupCampaignOpsPageSkeleton,
  CupCampaignWorkspaceSkeleton,
} from "@/components/ui/shimmer-skeletons";
import { useClientNavFullQuery } from "@/hooks/query/useClientNavFullQuery";
import { authHeaders, restClient } from "@/lib/api";
import { findClientNavHref, HOST_CAMPAIGN_OPS_CUP_KEY } from "@/lib/cup-campaign-href";
import { parseListPageSize } from "@/lib/parse-list-page-size";
import { useAuthStore } from "@/store/auth";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect } from "react";

type Chrome = Record<string, string | undefined>;

type Campaign = {
  entity_kind: string;
  entity_id: string;
  entity_title?: string;
};

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

export function CupCampaignOpsPage({ page }: { page: CupCampaignOpsPageId }) {
  const token = useAuthStore((s) => s.token);
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const kindRaw = (params.get("kind") || "").trim();
  const id = (params.get("id") || "").trim();
  const kind = kindRaw === "tournament" || kindRaw === "event" ? kindRaw : null;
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
  const navQuery = useClientNavFullQuery(Boolean(token));
  const redeemHref = findClientNavHref(navQuery.data?.events, "events_redeem");
  const pageSize = parseListPageSize(chrome?.list_page_size);
  const listQuery = useQuery({
    queryKey: ["cup-campaign-mine-picker", token ?? "", pageSize],
    enabled: Boolean(token) && pageSize > 0,
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<{
        campaigns: Campaign[];
        chrome: Chrome;
        platform_enabled?: boolean;
      }>("/cup-campaigns/mine", {
        headers: authHeaders(token),
        params: { skip: 0, limit: pageSize },
      });
      return data;
    },
  });

  const pick = useCallback(
    (nextKind: string, nextId: string) => {
      const qs = new URLSearchParams();
      qs.set("kind", nextKind);
      qs.set("id", nextId);
      try {
        sessionStorage.setItem(
          HOST_CAMPAIGN_OPS_CUP_KEY,
          JSON.stringify({ kind: nextKind, id: nextId }),
        );
      } catch {
        /* private mode */
      }
      router.replace(`${pathname}?${qs.toString()}`);
    },
    [pathname, router],
  );

  useEffect(() => {
    if (kind && id) {
      try {
        sessionStorage.setItem(HOST_CAMPAIGN_OPS_CUP_KEY, JSON.stringify({ kind, id }));
      } catch {
        /* private mode */
      }
      return;
    }
    if (kind || id || !listQuery.data) return;
    try {
      const raw = sessionStorage.getItem(HOST_CAMPAIGN_OPS_CUP_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { kind?: string; id?: string };
        const savedKind = (saved.kind || "").trim();
        const savedId = (saved.id || "").trim();
        const match = (listQuery.data.campaigns || []).find(
          (row) => row.entity_kind === savedKind && row.entity_id === savedId,
        );
        if (match) {
          pick(match.entity_kind, match.entity_id);
          return;
        }
      }
    } catch {
      /* ignore a bad stored cup */
    }
    if (page === "social") {
      const first = (listQuery.data.campaigns || [])[0];
      if (first?.entity_kind && first?.entity_id) pick(first.entity_kind, first.entity_id);
    }
  }, [kind, id, listQuery.data, page, pick]);

  if (
    !token ||
    (chromeQuery.isLoading && !chromeQuery.data) ||
    (listQuery.isLoading && !listQuery.data) ||
    (pageSize < 1 && !chromeQuery.isFetched)
  ) {
    return (
      <div className="space-y-4">
        <CupCampaignOpsPageSkeleton page={page} />
        {kind && id ? <CupCampaignWorkspaceSkeleton page={page} /> : null}
      </div>
    );
  }
  if (chromeQuery.isError || listQuery.isError) {
    const msg = label(chrome, "load_failed");
    return msg ? <p className="text-sm text-[var(--dama-danger)]">{msg}</p> : null;
  }
  if (listQuery.data?.platform_enabled === false) {
    const msg = label(chrome, "campaign_off");
    return msg ? <p className="text-sm text-[var(--dama-muted)]">{msg}</p> : null;
  }

  if (!kind || !id) {
    const rows = listQuery.data?.campaigns || [];
    return (
      <div className="space-y-4">
        {label(chrome, page === "overview" ? "overview_title" : `${page}_nav`) ? (
          <h1 className="text-xl font-semibold tracking-tight">
            {label(chrome, page === "overview" ? "overview_title" : `${page}_nav`)}
          </h1>
        ) : null}
        {label(chrome, "pick_cup_blurb") ? (
          <p className="text-sm text-[var(--dama-muted)]">{label(chrome, "pick_cup_blurb")}</p>
        ) : null}
        {page === "overview" && token ? <HostDoorCard token={token} chrome={chrome} /> : null}
        {label(chrome, "pick_cup_label") ? (
          <Field
            id="host-campaign-pick"
            label={label(chrome, "pick_cup_label")}
            className="max-w-md"
            description={label(chrome, "pick_cup_blurb") || undefined}
          >
            <Select
              value=""
              onValueChange={(value) => {
                const [nextKind, nextId] = value.split(":");
                if (nextKind && nextId) pick(nextKind, nextId);
              }}
            >
              <SelectTrigger id="host-campaign-pick">
                <SelectValue placeholder={label(chrome, "pick_cup_placeholder")} />
              </SelectTrigger>
              <SelectContent>
                {rows.map((row) => (
                  <SelectItem
                    key={`${row.entity_kind}-${row.entity_id}`}
                    value={`${row.entity_kind}:${row.entity_id}`}
                  >
                    {(row.entity_title || "").trim()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : null}
        {rows.length === 0 && label(chrome, "empty_campaigns") ? (
          <p className="text-sm text-[var(--dama-muted)]">{label(chrome, "empty_campaigns")}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {page === "overview" && token ? <HostDoorCard token={token} chrome={chrome} /> : null}
      {label(chrome, "pick_cup_label") ? (
        <Field
          id="host-campaign-pick-selected"
          label={label(chrome, "pick_cup_label")}
          className="max-w-md"
          description={label(chrome, "pick_cup_blurb") || undefined}
        >
          <Select
            value={`${kind}:${id}`}
            onValueChange={(value) => {
              const [nextKind, nextId] = value.split(":");
              if (nextKind && nextId) pick(nextKind, nextId);
            }}
          >
            <SelectTrigger id="host-campaign-pick-selected">
              <SelectValue placeholder={label(chrome, "pick_cup_placeholder")} />
            </SelectTrigger>
            <SelectContent>
              {(listQuery.data?.campaigns || []).map((row) => (
                <SelectItem
                  key={`${row.entity_kind}-${row.entity_id}`}
                  value={`${row.entity_kind}:${row.entity_id}`}
                >
                  {(row.entity_title || "").trim()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ) : null}
      <CupCampaignWorkspace
        token={token}
        entityKind={kind}
        entityId={id}
        page={page}
        redeemHref={redeemHref}
      />
    </div>
  );
}
