"use client";

import { CupCampaignCloseoutCard } from "@/components/campaign/CupCampaignCloseoutCard";
import { useConsoleFeatureFlagsQuery } from "@/hooks/query/useConsoleFeatureFlagsQuery";
import { restClient } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

function label(chrome: Record<string, string | undefined> | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

export default function CupCampaignRedeemPage() {
  const token = useAuthStore((s) => s.token);
  const flagsQuery = useConsoleFeatureFlagsQuery(token);
  const campaignOn = flagsQuery.data?.cupCampaignEnabled === true;
  const chromeQuery = useQuery({
    queryKey: ["cup-campaign-chrome"],
    enabled: Boolean(token) && campaignOn,
    queryFn: async () => {
      const { data } = await restClient.get<Record<string, string>>("/public/cup-campaign-chrome");
      return data;
    },
  });
  const chrome = chromeQuery.data;
  const backLabel = label(chrome, "admin_nav");
  if (!token || !campaignOn || !chrome || !backLabel || !label(chrome, "redeem_nav")) return null;
  return (
    <div className="space-y-4">
      <Link className="text-sm text-[var(--dama-gold)] underline" href="/cup-campaigns">
        {backLabel}
      </Link>
      <CupCampaignCloseoutCard token={token} chrome={chrome} />
    </div>
  );
}
