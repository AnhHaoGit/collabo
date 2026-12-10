import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SearchExplorer } from "@/components/search/search-explorer";
import { SEARCH_KIND_META, isSearchKind } from "@/lib/search-types";

type Params = { params: Promise<{ kind: string }> };

/* Static metadata: the kind is read again in the page body. */
export const metadata: Metadata = {
  title: "Search",
  description: "Find creators, brand members, brands and agencies on Collabo.",
};

export default async function SearchKindPage({ params }: Params) {
  const { kind } = await params;

  if (!isSearchKind(kind)) {
    notFound();
  }

  return <SearchExplorer key={kind} kind={kind} />;
}
