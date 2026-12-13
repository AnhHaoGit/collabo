import type { Metadata } from "next";
import { Suspense } from "react";
import { Receipt } from "@/components/billing/receipt";

export const metadata: Metadata = { title: "Receipt", robots: { index: false } };

async function PrintReceipt({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Receipt key={id} id={id} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <PrintReceipt params={params} />
    </Suspense>
  );
}
