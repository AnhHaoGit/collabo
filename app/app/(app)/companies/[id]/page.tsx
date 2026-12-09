import type { Metadata } from "next";
import { CompanyDetailPage } from "@/components/company/company-detail";

export const metadata: Metadata = {
  title: "Company profile",
  description: "A brand or agency profile on Collabo.",
};

export default async function CompanyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CompanyDetailPage companyId={id} />;
}
