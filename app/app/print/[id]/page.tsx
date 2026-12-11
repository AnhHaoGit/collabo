import type { Metadata } from "next";
import { Suspense } from "react";
import { PrintView } from "@/components/files/print-view";

export const metadata: Metadata = { title: "Print", robots: { index: false } };

async function PrintFile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PrintView key={id} id={id} />;
}

export default function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <PrintFile params={params} />
    </Suspense>
  );
}
