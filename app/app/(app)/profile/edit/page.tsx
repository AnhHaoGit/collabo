import type { Metadata } from "next";
import { ProfileForm } from "@/components/profile/profile-form";

export const metadata: Metadata = {
  title: "Edit profile",
  description: "Change your Collabo profile details.",
};

export default function EditProfilePage() {
  return <ProfileForm />;
}
