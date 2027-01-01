"use client";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { HostDoorCardSkeleton } from "@/components/ui/shimmer-skeletons";
import { authHeaders, restClient } from "@/lib/api";
import { apiRestUrl } from "@/lib/env";
import { invalidateCupCampaign } from "@/lib/invalidate";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Download, ExternalLink, QrCode } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type Chrome = Record<string, string | undefined>;

type Door = {
  token?: string;
  share_url?: string;
  qr_path?: string;
  qr_svg_path?: string;
};

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

function filenameFromDisposition(header: string | null, fallback: string): string {
  const match = /filename="?([^";]+)"?/i.exec(header || "");
  const name = (match?.[1] || "").trim();
  return name || fallback;
}

export function HostDoorCard({
  token,
  chrome,
  official,
}: {
  token?: string | null;
  chrome?: Chrome;
  official?: boolean;
}) {
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrPngFallbackFor, setQrPngFallbackFor] = useState("");
  const path = official ? "/console/host-doors/official" : "/host-doors/mine";
  const rotatePath = official ? "/console/host-doors/official/rotate" : "/host-doors/mine/rotate";
  const query = useQuery({
    queryKey: ["host-door-card", official ? "official" : "mine", token ?? ""],
    enabled:
      Boolean(token) && Boolean(label(chrome, official ? "door_official_title" : "door_title")),
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<Door>(path, { headers: authHeaders(token) });
      return data;
    },
  });
  const rotate = useMutation({
    mutationFn: async () => {
      const { data } = await restClient.post<Door>(rotatePath, {}, { headers: authHeaders(token) });
      return data;
    },
    onSuccess: async () => {
      setConfirm(false);
      const msg = label(chrome, "door_rotated");
      if (msg) toast.success(msg);
      await invalidateCupCampaign(qc);
    },
  });
  const door = query.data;
  const title = label(chrome, official ? "door_official_title" : "door_title");
  const qrToken = (door?.token || "").trim();
  const qrPngFallback = Boolean(qrToken) && qrPngFallbackFor === qrToken;
  if (!token || !title) return null;
  if (query.isLoading && !query.data) return <HostDoorCardSkeleton />;
  const share = (door?.share_url || "").trim();
  const pngLabel = label(chrome, "door_download_png") || label(chrome, "door_download");
  const svgLabel = label(chrome, "door_download_svg");
  const copyLabel = label(chrome, "door_copy");
  const openLabel = label(chrome, "door_open") || label(chrome, "door_open_cup");
  const qrPngSrc = qrToken
    ? `${apiRestUrl()}/host-doors/${encodeURIComponent(qrToken)}/qr.png?v=${encodeURIComponent(qrToken)}`
    : "";
  const qrSvgSrc = qrToken
    ? `${apiRestUrl()}/host-doors/${encodeURIComponent(qrToken)}/qr.svg?v=${encodeURIComponent(qrToken)}`
    : "";
  const qrSrc = qrPngFallback ? qrPngSrc : qrSvgSrc || qrPngSrc;

  const download = async (format: "png" | "svg") => {
    if (!qrToken) return;
    const res = await fetch(
      `${apiRestUrl()}/host-doors/${encodeURIComponent(qrToken)}/qr.${format}`,
    );
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filenameFromDisposition(
      res.headers.get("Content-Disposition"),
      `${qrToken}.${format}`,
    );
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
      <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-tight">
        <QrCode className="h-4 w-4" aria-hidden />
        {title}
      </h2>
      {label(chrome, official ? "door_official_blurb" : "door_blurb") ? (
        <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--dama-muted)]">
          {label(chrome, official ? "door_official_blurb" : "door_blurb")}
        </p>
      ) : null}
      <div className="flex flex-col items-center gap-6">
        <div className="mt-4 rounded-2xl border border-[var(--dama-border)] bg-white p-4 shadow-xl">
          {qrSrc ? (
            <img
              src={qrSrc}
              alt={title}
              className="h-[140px] w-[140px] object-contain"
              onError={() => {
                if (qrToken) setQrPngFallbackFor(qrToken);
              }}
            />
          ) : (
            <div className="flex h-[140px] w-[140px] items-center justify-center rounded-xl border border-dashed border-[var(--dama-border)] bg-[var(--dama-card)]">
              <QrCode className="h-10 w-10 text-[var(--dama-muted)]" aria-hidden />
            </div>
          )}
        </div>
        {share ? (
          <p className="break-all px-2 text-center text-[10px] font-bold uppercase tracking-widest text-[var(--dama-muted)]">
            {share}
          </p>
        ) : null}
        <div className="w-full space-y-2">
          {pngLabel ? (
            <Button
              size="sm"
              variant="outline"
              className="h-9 w-full text-xs font-bold uppercase tracking-widest"
              disabled={!qrToken}
              onClick={() => void download("png")}
            >
              <Download className="h-4 w-4" aria-hidden />
              {pngLabel}
            </Button>
          ) : null}
          {svgLabel ? (
            <Button
              size="sm"
              variant="outline"
              className="h-9 w-full text-xs font-bold uppercase tracking-widest"
              disabled={!qrToken}
              onClick={() => void download("svg")}
            >
              <Download className="h-4 w-4" aria-hidden />
              {svgLabel}
            </Button>
          ) : null}
          {copyLabel ? (
            <Button
              size="sm"
              variant="ghost"
              className="h-9 w-full text-xs font-bold uppercase tracking-widest"
              disabled={!share}
              onClick={async () => {
                if (!share) return;
                await navigator.clipboard.writeText(share);
                setCopied(true);
                const msg = label(chrome, "door_copied");
                if (msg) toast.success(msg);
                window.setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? (
                <Check className="h-4 w-4 text-[var(--dama-success)]" aria-hidden />
              ) : (
                <Copy className="h-4 w-4" aria-hidden />
              )}
              {copyLabel}
            </Button>
          ) : null}
        </div>
      </div>
      {share ? (
        <div className="space-y-2">
          {label(chrome, "door_link_label") ? (
            <p className="text-xs font-medium text-[var(--dama-muted)]">
              {label(chrome, "door_link_label")}
            </p>
          ) : null}
          <div className="flex items-center gap-2 rounded-xl border border-[var(--dama-border)] bg-[var(--dama-input)] px-3 py-2.5">
            <code className="min-w-0 flex-1 truncate font-mono text-xs">{share}</code>
            {copyLabel ? (
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 shrink-0"
                title={copyLabel}
                aria-label={copyLabel}
                onClick={async () => {
                  await navigator.clipboard.writeText(share);
                  setCopied(true);
                  const msg = label(chrome, "door_copied");
                  if (msg) toast.success(msg);
                  window.setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? (
                  <Check className="h-4 w-4 text-[var(--dama-success)]" aria-hidden />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden />
                )}
              </Button>
            ) : null}
            {openLabel ? (
              <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" asChild>
                <a
                  href={share}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={openLabel}
                  aria-label={openLabel}
                >
                  <ExternalLink className="h-4 w-4" aria-hidden />
                </a>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
      {label(chrome, "door_rotate") ? (
        <Button size="sm" variant="outline" onClick={() => setConfirm(true)}>
          {label(chrome, "door_rotate")}
        </Button>
      ) : null}
      {label(chrome, "door_rotate_confirm") ? (
        <ConfirmDialog
          open={confirm}
          title={label(chrome, "door_rotate")}
          description={label(chrome, "door_rotate_confirm")}
          cancelLabel={label(chrome, "cancel_action")}
          confirmLabel={label(chrome, "door_rotate")}
          pendingLabel={label(chrome, "door_rotate_pending") || undefined}
          onConfirm={() => rotate.mutate()}
          isPending={rotate.isPending}
          onOpenChange={setConfirm}
        />
      ) : null}
    </section>
  );
}
