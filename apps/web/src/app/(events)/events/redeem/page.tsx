"use client";

import { CupCampaignCloseoutCard } from "@/components/campaign/CupCampaignCloseoutCard";
import { useFeatureFlagsQuery } from "@/hooks/query/useFeatureFlagsQuery";
import { restClient } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { useQuery } from "@tanstack/react-query";

export default function EventsRedeemPage() {
  const token = useAuthStore((s) => s.token);
  const featureFlagsQuery = useFeatureFlagsQuery();
  const campaignOn = featureFlagsQuery.data?.cupCampaignEnabled === true;
  const chromeQuery = useQuery({
    queryKey: ["cup-campaign-chrome"],
    enabled: Boolean(token) && campaignOn,
    queryFn: async () => {
      const { data } = await restClient.get<Record<string, string>>("/public/cup-campaign-chrome");
      return data;
    },
  });

  if (!token || !campaignOn) return null;
  return <CupCampaignCloseoutCard token={token} chrome={chromeQuery.data} />;
}
