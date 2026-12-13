import type { Metadata } from "next";
import { BillingPage } from "@/components/billing/billing-page";

export const metadata: Metadata = { title: "Billing", description: "Your plan and payment history." };

export default function Page() {
  return <BillingPage />;
}
