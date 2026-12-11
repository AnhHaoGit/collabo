import type { Metadata } from "next";
import { ApplicationReview } from "@/components/campaigns/application-review";

export const metadata: Metadata = {
  title: "Application",
  description: "Review an application to your campaign.",
};

export default async function ApplicationReviewPage({
  params,
}: {
  params: Promise<{ id: string; applicationId: string }>;
}) {
  const { id, applicationId } = await params;
  return <ApplicationReview key={applicationId} campaignId={id} applicationId={applicationId} />;
}
