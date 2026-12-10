"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { HeartIcon, SearchIcon } from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import { ProfileCard } from "@/components/search/profile-card";
import { EmptyState, PageHeader, PageShell } from "@/components/ui";
import {
  SEARCH_KIND_META,
  type SearchCard,
  type SearchKind,
} from "@/lib/search-types";

type Group = { kind: SearchKind; items: SearchCard[] };

export function FavouritesView() {
  const { t } = usePreferences();
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch("/api/favourites", { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as {
        groups?: Group[];
        error?: string;
      };

      if (!response.ok || !data.groups) {
        setError(data.error ?? t.toast.loadFailed);
        setLoading(false);
        return;
      }

      setGroups(data.groups);
      setError(null);
      setLoading(false);
    } catch {
      setError(t.toast.loadFailed);
      setLoading(false);
    }
  }, [t.toast.loadFailed]);

  useEffect(() => {
    void load();
  }, [load]);

  async function remove(card: SearchCard) {
    setBusyId(card.id);

    try {
      const response = await fetch("/api/favourites", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: card.kind, targetId: card.id }),
      });

      if (!response.ok) {
        throw new Error("failed");
      }

      setGroups((prev) =>
        prev
          .map((group) =>
            group.kind === card.kind
              ? {
                  ...group,
                  items: group.items.filter((item) => item.id !== card.id),
                }
              : group,
          )
          .filter((group) => group.items.length > 0),
      );
      toast.success(t.toast.favouriteRemoved);
    } catch {
      toast.error(t.toast.saveFailed);
    } finally {
      setBusyId(null);
    }
  }

  const total = groups.reduce((sum, group) => sum + group.items.length, 0);

  return (
    <PageShell>
      <PageHeader
        eyebrow="Shortlist"
        title="Favourites"
        description="The profiles you want to work with next, kept in one place."
      >
        {total ? <span className="tag">{total} saved</span> : null}
      </PageHeader>

      {error ? (
        <p role="alert" className="alert alert-error">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-64 animate-pulse rounded-card bg-mist/60"
            />
          ))}
        </div>
      ) : null}

      {!loading && !error && total === 0 ? (
        <EmptyState
          icon={<HeartIcon className="h-[18px] w-[18px]" />}
          title="Your shortlist is empty"
          description="Press the heart on any search result and the profile waits for you here."
          items={["KOL & KOC", "Members", "Brands", "Agencies"]}
        />
      ) : null}

      <div className="space-y-9">
        {groups.map((group) => (
          <section key={group.kind}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="section-title">
                {SEARCH_KIND_META[group.kind].title}
                <span className="rounded-full bg-mist px-2 py-0.5 text-[11px] font-semibold text-sage-dark">
                  {group.items.length}
                </span>
              </h2>
              <Link
                href={`/app/search/${group.kind}`}
                className="inline-flex items-center gap-1.5 text-[11.5px] text-ink-soft transition-colors hover:text-sage-dark"
              >
                <SearchIcon className="h-3.5 w-3.5" />
                Search more
              </Link>
            </div>

            <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {group.items.map((card) => (
                <ProfileCard
                  key={`${card.kind}-${card.id}`}
                  card={card}
                  busy={busyId === card.id}
                  onToggleFavourite={remove}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </PageShell>
  );
}
