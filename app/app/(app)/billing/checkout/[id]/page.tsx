import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutPage } from "@/components/billing/checkout-page";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

async function Checkout({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CheckoutPage key={id} id={id} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <Checkout params={params} />
    </Suspense>
  );
}
