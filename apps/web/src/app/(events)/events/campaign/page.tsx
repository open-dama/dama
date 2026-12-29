"use client";

import { CupCampaignWorkspace } from "@/components/campaign/CupCampaignWorkspace";
import { useAuthStore } from "@/store/auth";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function CampaignInner() {
  const token = useAuthStore((s) => s.token);
  const params = useSearchParams();
  const id = (params.get("id") || "").trim();
  const kindRaw = (params.get("kind") || "").trim();
  const kind = kindRaw === "tournament" || kindRaw === "event" ? kindRaw : null;
  if (!token || !id || !kind) return null;
  return <CupCampaignWorkspace token={token} entityKind={kind} entityId={id} />;
}

export default function EventsCampaignPage() {
  return (
    <Suspense fallback={null}>
      <CampaignInner />
    </Suspense>
  );
}
