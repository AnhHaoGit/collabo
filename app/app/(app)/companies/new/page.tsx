import type { Metadata } from "next";
import { CompanyForm } from "@/components/company/company-form";

export const metadata: Metadata = {
  title: "New company profile",
  description: "Create your brand or agency profile on Collabo.",
};

export default function NewCompanyPage() {
  return <CompanyForm />;
}
