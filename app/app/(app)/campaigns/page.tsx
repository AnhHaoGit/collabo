import type { Metadata } from "next";
import { CampaignsPage } from "@/components/campaigns/campaigns-page";

export const metadata: Metadata = {
  title: "All campaigns",
  description: "Every campaign of your brands on Collabo.",
};

export default function AllCampaignsPage() {
  return <CampaignsPage />;
}
