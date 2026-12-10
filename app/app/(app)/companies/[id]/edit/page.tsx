import type { Metadata } from "next";
import { CompanyForm } from "@/components/company/company-form";

export const metadata: Metadata = {
  title: "Edit company profile",
  description: "Edit your brand or agency profile on Collabo.",
};

export default async function EditCompanyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CompanyForm companyId={id} />;
}
