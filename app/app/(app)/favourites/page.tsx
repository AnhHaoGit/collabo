import type { Metadata } from "next";
import { FavouritesView } from "@/components/favourites/favourites-view";

export const metadata: Metadata = {
  title: "Favourites",
  description: "Saved creators, members, brands and agencies on Collabo.",
};

export default function FavouritesPage() {
  return <FavouritesView />;
}
