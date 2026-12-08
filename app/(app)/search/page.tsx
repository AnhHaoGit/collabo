import type { Metadata } from "next";
import { SearchIcon } from "@/components/icons";
import { EmptyState, PageHeader, PageShell } from "@/components/ui";

export const metadata: Metadata = {
  title: "Search",
  description: "Find KOLs, KOCs and booking agencies on Collabo.",
};

export default function SearchPage() {
  return (
    <PageShell>
      <PageHeader
        eyebrow="Discover"
        title="Search"
        description="Find KOLs, KOCs and booking agencies with AI-assisted search and layered filters."
      >
        <span className="tag">Brands &amp; agencies</span>
      </PageHeader>

      <div className="relative">
        <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
        <input
          type="search"
          placeholder="Search creators, agencies, niches…"
          className="field pl-11"
          disabled
          aria-label="Search creators, agencies and niches"
        />
      </div>
      <p className="mt-2 text-[11.5px] text-ink-faint">
        Search turns on with the next build — profiles and filters are being
        wired up.
      </p>

      <div className="mt-8">
        <EmptyState
          icon={<SearchIcon className="h-[18px] w-[18px]" />}
          title="Profiles are on their way"
          description="Creator and agency profiles, follower ranges, niches and past campaigns will be searchable here."
          items={[
            "AI search",
            "Follower range",
            "Niche",
            "Past campaigns",
            "Platform",
          ]}
        />
      </div>
    </PageShell>
  );
}
