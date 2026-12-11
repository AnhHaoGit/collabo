import type { Metadata } from "next";
import { Suspense } from "react";
import { TodosPage } from "@/components/planner/todos-page";

export const metadata: Metadata = {
  title: "To-do list",
  description: "Your personal tasks and reminders on Collabo.",
};

export default function Page() {
  return (
    <Suspense>
      <TodosPage />
    </Suspense>
  );
}
