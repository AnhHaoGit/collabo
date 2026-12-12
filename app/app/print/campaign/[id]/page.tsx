import type { Metadata } from "next";
import { Suspense } from "react";
import { CampaignReport } from "@/components/campaigns/campaign-report";

export const metadata: Metadata = { title: "Campaign report", robots: { index: false } };

async function Report({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CampaignReport key={id} campaignId={id} />;
}

export default function CampaignReportPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <Report params={params} />
    </Suspense>
  );
}
