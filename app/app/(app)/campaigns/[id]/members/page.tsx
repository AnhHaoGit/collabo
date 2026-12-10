import type { Metadata } from "next";
import { CampaignMembers } from "@/components/campaigns/campaign-members";

export const metadata: Metadata = {
  title: "Campaign members",
  description: "Members and applications of a campaign on Collabo.",
};

export default async function CampaignMembersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CampaignMembers key={id} campaignId={id} />;
}
