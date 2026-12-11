import type { Metadata } from "next";
import { FilesHub } from "@/components/files/files-hub";

export const metadata: Metadata = {
  title: "Files",
  description: "Contracts, docs and sheets for your campaigns — edited together and confirmed by both sides.",
};

export default function FilesPage() {
  return <FilesHub />;
}
