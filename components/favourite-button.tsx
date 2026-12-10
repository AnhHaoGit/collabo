"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { HeartIcon } from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import type { SearchKind } from "@/lib/search-types";

/** Save or remove one profile from the detail page. Loads its own state. */
export function FavouriteButton({
  kind,
  targetId,
}: {
  kind: SearchKind;
  targetId: string;
}) {
  const { t } = usePreferences();
  const [favourite, setFavourite] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    fetch("/api/favourites", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind }),
      cache: "no-store",
    })
      .then((response) => response.json())
      .then((data: { ids?: string[] }) => {
        if (active) {
          setFavourite(Boolean(data.ids?.includes(targetId)));
        }
      })
      .catch(() => {
        if (active) {
          setFavourite(false);
        }
      });

    return () => {
      active = false;
    };
  }, [kind, targetId]);

  async function toggle() {
    const previous = favourite ?? false;

    setBusy(true);
    setFavourite(!previous);

    try {
      const response = await fetch("/api/favourites", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, targetId }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        favourite?: boolean;
      };

      if (!response.ok || typeof data.favourite !== "boolean") {
        throw new Error("failed");
      }

      setFavourite(data.favourite);
      toast.success(
        data.favourite ? t.toast.favouriteAdded : t.toast.favouriteRemoved,
      );
    } catch {
      setFavourite(previous);
      toast.error(t.toast.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  const saved = favourite === true;

  return (
    <button
      type="button"
      className={`btn btn-sm ${
        saved
          ? "border-transparent bg-[#f43f5e] text-[#ffffff] shadow-lift hover:bg-[#e11d48]"
          : "btn-secondary hover:border-[#fda4af] hover:text-[#e11d48]"
      }`}
      aria-pressed={saved}
      disabled={busy || favourite === null}
      onClick={toggle}
    >
      <HeartIcon className={`h-3.5 w-3.5 ${saved ? "fill-current" : ""}`} />
      {saved ? "Saved" : "Save to favourites"}
    </button>
  );
}
