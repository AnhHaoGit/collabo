import type { Metadata } from "next";
import { ProfileView } from "@/components/profile/profile-view";

export const metadata: Metadata = {
  title: "Profile",
  description:
    "Your Collabo profile — the details brands, agencies and creators see.",
};

export default function ProfilePage() {
  return <ProfileView />;
}
