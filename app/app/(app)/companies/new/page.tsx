import type { Metadata } from "next";
import { CompanyForm } from "@/components/company/company-form";

export const metadata: Metadata = {
  title: "New company profile",
  description: "Create a brand or agency profile on Collabo.",
};

export default function NewCompanyPage() {
  return <CompanyForm />;
}
