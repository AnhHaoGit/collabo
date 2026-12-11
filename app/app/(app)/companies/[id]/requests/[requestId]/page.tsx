import type { Metadata } from "next";
import { JoinRequestReview } from "@/components/company/join-requests";

export const metadata: Metadata = {
  title: "Join request",
  description: "Review someone who asked to join your brand.",
};

export default async function JoinRequestRoute({
  params,
}: {
  params: Promise<{ id: string; requestId: string }>;
}) {
  const { id, requestId } = await params;
  return <JoinRequestReview key={requestId} companyId={id} requestId={requestId} />;
}
