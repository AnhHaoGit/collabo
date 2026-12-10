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
        <div className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
          <div className="h-64 animate-pulse rounded-panel bg-white/50" />
        </div>
      }
    >
      <HomeContent />
    </Suspense>
  );
}
