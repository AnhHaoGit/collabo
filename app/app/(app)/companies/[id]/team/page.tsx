import type { Metadata } from "next";
import { CompanyTeamPage } from "@/components/company/company-team";

export const metadata: Metadata = {
  title: "Company team",
  description: "Manage who works on a brand or agency profile on Collabo.",
};

export default async function CompanyTeamRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CompanyTeamPage companyId={id} />;
}
