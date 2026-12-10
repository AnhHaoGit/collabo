import type { Metadata } from "next";
import { CampaignForm } from "@/components/campaigns/form/campaign-form";

export const metadata: Metadata = {
  title: "New campaign",
  description: "Create an advertising campaign for your brand on Collabo.",
};

export default function NewCampaignPage() {
  return <CampaignForm />;
}
