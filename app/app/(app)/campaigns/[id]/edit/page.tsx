import type { Metadata } from "next";
import { CampaignForm } from "@/components/campaigns/form/campaign-form";

export const metadata: Metadata = {
  title: "Edit campaign",
  description: "Edit a campaign on Collabo.",
};

export default async function EditCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CampaignForm key={id} campaignId={id} />;
}
