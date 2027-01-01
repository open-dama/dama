"use client";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { HostDoorCardSkeleton } from "@/components/ui/shimmer-skeletons";
import { authHeaders, restClient } from "@/lib/api";
import { apiRestUrl } from "@/lib/env";
import { invalidateCupCampaign } from "@/lib/invalidate";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

type Chrome = Record<string, string | undefined>;

type Door = {
  token?: string;
  share_url?: string;
  qr_path?: string;
};

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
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
  if (!token || !title) return null;
  if (query.isLoading && !query.data) return <HostDoorCardSkeleton />;
  const share = (door?.share_url || "").trim();
  const qrToken = (door?.token || "").trim();

  const download = async () => {
    if (!qrToken) return;
    const res = await fetch(`${apiRestUrl()}/host-doors/${encodeURIComponent(qrToken)}/qr.png`);
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${qrToken}.png`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-2 rounded-lg border border-[var(--dama-border)] p-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      {label(chrome, official ? "door_official_blurb" : "door_blurb") ? (
        <p className="text-sm text-[var(--dama-muted)]">
          {label(chrome, official ? "door_official_blurb" : "door_blurb")}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {share && label(chrome, "door_copy") ? (
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              await navigator.clipboard.writeText(share);
              const msg = label(chrome, "door_copied");
              if (msg) toast.success(msg);
            }}
          >
            {label(chrome, "door_copy")}
          </Button>
        ) : null}
        {qrToken && label(chrome, "door_download") ? (
          <Button size="sm" variant="outline" onClick={() => void download()}>
            {label(chrome, "door_download")}
          </Button>
        ) : null}
        {label(chrome, "door_rotate") ? (
          <Button size="sm" variant="outline" onClick={() => setConfirm(true)}>
            {label(chrome, "door_rotate")}
          </Button>
        ) : null}
      </div>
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
