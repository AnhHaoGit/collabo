import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CampaignDetail } from "@/components/campaigns/campaign-detail";
import { CompanyDetailPage } from "@/components/company/company-detail";
import { ProfileView } from "@/components/profile/profile-view";
import { SEARCH_KIND_META, isSearchKind } from "@/lib/search-types";

type Params = { params: Promise<{ kind: string; id: string }> };

export const metadata: Metadata = {
  title: "Profile",
  description: "A profile on Collabo.",
};

export default async function SearchDetailPage({ params }: Params) {
  const { kind, id } = await params;

  if (!isSearchKind(kind)) {
    notFound();
  }

  const backHref = `/app/search/${kind}`;

  if (kind === "campaign") {
    return (
      <CampaignDetail
        key={id}
        campaignId={id}
        backHref={backHref}
        backLabel={`Back to ${SEARCH_KIND_META[kind].label}`}
      />
    );
  }

  if (kind === "brand" || kind === "agency") {
    return (
      <CompanyDetailPage
        key={id}
        companyId={id}
        favouriteKind={kind}
        backHref={backHref}
        backLabel={`Back to ${SEARCH_KIND_META[kind].label}`}
      />
    );
  }

  return (
    <ProfileView
      key={id}
      userId={id}
      favouriteKind={kind}
      backHref={backHref}
      backLabel={`Back to ${SEARCH_KIND_META[kind].label}`}
    />
  );
}
