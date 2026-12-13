import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";

export const metadata: Metadata = {
  title: {
    absolute: "Collabo — Launch a creator campaign in minutes",
  },
  description:
    "Collabo keeps the brief, chat, agreement, samples, budget and revenue report in one thread for brands, agencies and creators worldwide.",
};

export default function Home() {
  return <LandingPage />;
}
