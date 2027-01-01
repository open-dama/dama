"use client";

import { Button } from "@/components/ui/button";
import { authHeaders, restClient } from "@/lib/api";
import { cupDeviceFingerprint, cupGps, cupVisitorId } from "@/lib/cup-visitor-id";
import { invalidateCupCampaign } from "@/lib/invalidate";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ExternalLink,
  Facebook,
  Globe,
  Instagram,
  Linkedin,
  MessageCircle,
  Music2,
  Send,
  Twitter,
  Youtube,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type Chrome = Record<string, string | undefined>;

type SocialLink = {
  id: string;
  platform_key: string;
  name: string;
  url: string;
  icon?: string;
  points: number;
  claimed?: boolean;
};

function SocialGlyph({ icon }: { icon: string }) {
  const cls = "h-4 w-4";
  switch (icon) {
    case "instagram":
      return <Instagram className={cls} aria-hidden />;
    case "facebook":
      return <Facebook className={cls} aria-hidden />;
    case "twitter":
      return <Twitter className={cls} aria-hidden />;
    case "tiktok":
      return <Music2 className={cls} aria-hidden />;
    case "youtube":
      return <Youtube className={cls} aria-hidden />;
    case "linkedin":
      return <Linkedin className={cls} aria-hidden />;
    case "telegram":
      return <Send className={cls} aria-hidden />;
    case "whatsapp":
      return <MessageCircle className={cls} aria-hidden />;
    default:
      return <Globe className={cls} aria-hidden />;
  }
}

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

export function CupCampaignSocialEarn({
  token,
  entityKind,
  entityId,
  chrome,
  links,
}: {
  token?: string | null;
  entityKind: string;
  entityId: string;
  chrome?: Chrome;
  links?: SocialLink[];
}) {
  const qc = useQueryClient();
  const [sessionId, setSessionId] = useState("");
  const [activeKey, setActiveKey] = useState("");
  const rows = (links || []).filter((row) => (row.url || "").trim() && (row.name || "").trim());
  const sessionQuery = useQuery({
    queryKey: ["cup-social-session", token ?? "", sessionId],
    enabled: Boolean(token) && Boolean(sessionId),
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 1500,
    queryFn: async () => {
      const { data } = await restClient.get<{ session?: { state?: string } }>(
        `/cup-campaigns/social/sessions/${encodeURIComponent(sessionId)}`,
        { headers: authHeaders(token) },
      );
      return data.session;
    },
  });
  useEffect(() => {
    if (!sessionId) return;
    const onVis = () => {
      if (document.visibilityState === "visible") {
        void sessionQuery.refetch();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [sessionId, sessionQuery]);

  const start = useMutation({
    mutationFn: async (link: SocialLink) => {
      const gps = await cupGps();
      const { data } = await restClient.post<{ session?: { id?: string } }>(
        `/cup-campaigns/${entityKind}/${entityId}/social/start`,
        {
          platform_key: link.platform_key,
          fingerprint: cupDeviceFingerprint(),
          visitor_id: cupVisitorId(),
          user_agent: navigator.userAgent,
          latitude: gps.latitude,
          longitude: gps.longitude,
        },
        { headers: authHeaders(token) },
      );
      return { link, sessionId: (data.session?.id || "").trim() };
    },
    onSuccess: ({ link, sessionId: next }) => {
      setActiveKey(link.platform_key);
      setSessionId(next);
      window.open(link.url, "_blank", "noopener,noreferrer");
    },
    onError: () => {
      const msg = label(chrome, "err_social_invalid");
      if (msg) toast.error(msg);
    },
  });

  const claim = useMutation({
    mutationFn: async () => {
      const gps = await cupGps();
      await restClient.post(
        `/cup-campaigns/${entityKind}/${entityId}/social/claim`,
        {
          session_id: sessionId,
          fingerprint: cupDeviceFingerprint(),
          visitor_id: cupVisitorId(),
          user_agent: navigator.userAgent,
          latitude: gps.latitude,
          longitude: gps.longitude,
        },
        { headers: authHeaders(token) },
      );
    },
    onSuccess: async () => {
      setSessionId("");
      setActiveKey("");
      await invalidateCupCampaign(qc);
    },
    onError: (err: unknown) => {
      const key =
        (err as { response?: { data?: { error_key?: string } } }).response?.data?.error_key || "";
      const msg = label(chrome, key) || label(chrome, "err_social_claimed");
      if (msg) toast.error(msg);
    },
  });

  if (!token || rows.length === 0 || !label(chrome, "social_player_title")) return null;
  const state = (sessionQuery.data?.state || "").trim();

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label(chrome, "social_player_title")}</p>
      {label(chrome, "social_player_blurb") ? (
        <p className="text-xs text-[var(--dama-muted)]">{label(chrome, "social_player_blurb")}</p>
      ) : null}
      <ul className="space-y-2">
        {rows.map((link) => {
          const claimed = link.claimed === true;
          const waiting = activeKey === link.platform_key && sessionId;
          return (
            <li key={link.id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex min-w-0 items-start gap-2 text-sm">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--dama-border)] bg-[var(--dama-surface)]">
                  <SocialGlyph icon={link.icon || ""} />
                </span>
                <span className="min-w-0">
                  <span className="block">
                    {link.name}
                    {typeof link.points === "number" ? ` · ${link.points}` : ""}
                  </span>
                  {link.platform_key ? (
                    <span className="block text-xs text-[var(--dama-muted)]">
                      {link.platform_key}
                    </span>
                  ) : null}
                  {link.url ? (
                    <span className="block truncate text-xs text-[var(--dama-muted)]">
                      {link.url}
                    </span>
                  ) : null}
                </span>
              </span>
              {claimed && label(chrome, "social_claimed") ? (
                <span className="text-xs text-[var(--dama-muted)]">
                  {label(chrome, "social_claimed")}
                </span>
              ) : waiting && state === "ready" && label(chrome, "social_claim") ? (
                <Button
                  size="sm"
                  onClick={() => claim.mutate()}
                  disabled={claim.isPending}
                  isLoading={claim.isPending && Boolean(label(chrome, "social_claim_pending"))}
                  pendingLabel={label(chrome, "social_claim_pending") || undefined}
                >
                  {label(chrome, "social_claim")}
                </Button>
              ) : waiting && label(chrome, "social_wait") ? (
                <span className="text-xs text-[var(--dama-muted)]">
                  {label(chrome, "social_wait")}
                </span>
              ) : label(chrome, "social_open") ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => start.mutate(link)}
                  disabled={start.isPending}
                  isLoading={
                    start.isPending &&
                    start.variables?.platform_key === link.platform_key &&
                    Boolean(label(chrome, "social_open_pending"))
                  }
                  pendingLabel={label(chrome, "social_open_pending") || undefined}
                >
                  <ExternalLink className="h-4 w-4" aria-hidden />
                  {label(chrome, "social_open")}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
