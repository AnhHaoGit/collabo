import type { Metadata } from "next";
import { CampaignDashboard } from "@/components/campaigns/campaign-dashboard";

export const metadata: Metadata = {
  title: "Campaign dashboard",
  description: "Contracts, docs and sheets for one campaign.",
};

export default async function CampaignDashboardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CampaignDashboard key={id} campaignId={id} />;
}
