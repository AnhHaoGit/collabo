import type { Metadata } from "next";
import { NotesPage } from "@/components/planner/notes-page";

export const metadata: Metadata = {
  title: "Notes",
  description: "Your personal sticky notes on Collabo.",
};

export default function Page() {
  return <NotesPage />;
}
