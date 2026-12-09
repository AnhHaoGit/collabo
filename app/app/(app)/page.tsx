import type { Metadata } from "next";
import { Suspense } from "react";
import { HomeContent } from "@/components/home/home-content";

export const metadata: Metadata = {
  title: "Home",
  description: "Your Collabo collaboration desk.",
};

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-6 py-10 sm:px-8 lg:px-12 lg:py-14">
          <div className="h-64 animate-pulse rounded-panel bg-white/50" />
        </div>
      }
    >
      <HomeContent />
    </Suspense>
  );
}
