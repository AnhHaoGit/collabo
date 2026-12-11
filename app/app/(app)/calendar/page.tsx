import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarPage } from "@/components/planner/calendar-page";

export const metadata: Metadata = {
  title: "Calendar",
  description: "Your personal calendar on Collabo.",
};

export default function Page() {
  return (
    <Suspense>
      <CalendarPage />
    </Suspense>
  );
}
