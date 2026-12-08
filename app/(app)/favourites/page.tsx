import type { Metadata } from "next";
import { HeartIcon } from "@/components/icons";
import { EmptyState, PageHeader, PageShell } from "@/components/ui";

export const metadata: Metadata = {
  title: "Favourites",
  description: "Saved creators and agencies on Collabo.",
};

export default function FavouritesPage() {
  return (
    <PageShell>
      <PageHeader
        eyebrow="Shortlist"
        title="Favourites"
        description="Keep the creators and agencies you want to work with next."
      />

      <EmptyState
        icon={<HeartIcon className="h-[18px] w-[18px]" />}
        title="Your shortlist is empty"
        description="Save a profile from search and it will wait for you here, ready for the next campaign."
        items={["Creators", "Agencies", "Notes"]}
      />
    </PageShell>
  );
}
