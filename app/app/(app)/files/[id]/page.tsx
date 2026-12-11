import type { Metadata } from "next";
import { FilePage } from "@/components/files/file-workspace";

export const metadata: Metadata = {
  title: "File",
  description: "Edit a doc, sheet or contract.",
};

export default async function FileRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FilePage key={id} id={id} />;
}
