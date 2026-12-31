"use client";

import { CupCampaignOpsPage } from "@/components/campaign/CupCampaignOpsPage";
import { CupCampaignWorkspaceSkeleton } from "@/components/ui/shimmer-skeletons";
import { Suspense } from "react";

export default function CupCampaignSetupPage() {
  return (
    <Suspense fallback={<CupCampaignWorkspaceSkeleton />}>
      <CupCampaignOpsPage page="setup" />
    </Suspense>
  );
}
