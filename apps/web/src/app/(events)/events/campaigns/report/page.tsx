"use client";

import { CupCampaignOpsPage } from "@/components/campaign/CupCampaignOpsPage";
import { CupCampaignOpsRouteFallback } from "@/components/ui/shimmer-skeletons";
import { Suspense } from "react";

export default function EventsCampaignReportPage() {
  return (
    <Suspense fallback={<CupCampaignOpsRouteFallback page="report" />}>
      <CupCampaignOpsPage page="report" />
    </Suspense>
  );
}
