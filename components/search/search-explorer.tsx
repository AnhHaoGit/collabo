"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { MultiSelectDropdown } from "@/components/form/multi-select";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BuildingIcon,
  CameraIcon,
  CampaignsIcon,
  SearchIcon,
  ShoppingBagIcon,
  SparklesIcon,
  UsersIcon,
} from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import { ProfileCard } from "@/components/search/profile-card";
import { EmptyState, PageHeader, PageShell } from "@/components/ui";
import {
  FILTER_GROUPS,
  SEARCH_KINDS,
  SEARCH_KIND_META,
  SORT_OPTIONS,
  countActiveFilters,
  type FilterDef,
  type SearchCard,
  type SearchFilters,
  type SearchKind,
  type SearchResult,
} from "@/lib/search-types";

const KIND_ICON: Record<SearchKind, typeof SearchIcon> = {
  kol: CameraIcon,
  staff: UsersIcon,
  brand: ShoppingBagIcon,
  agency: BuildingIcon,
  campaign: CampaignsIcon,
};

const AI_HINT =
  "Write what you need in your own words. Filters run before the AI call, so only the matching profiles are sent to the model.";

function pageWindow(page: number, pageCount: number): number[] {
  const from = Math.max(1, Math.min(page - 1, pageCount - 2));
  const to = Math.min(pageCount, from + 2);
  const pages: number[] = [];

  for (let index = from; index <= to; index += 1) {
    pages.push(index);
  }

  return pages;
}

export function SearchExplorer({ kind }: { kind: SearchKind }) {
  const { t } = usePreferences();
  const meta = SEARCH_KIND_META[kind];
  const groups = FILTER_GROUPS[kind];

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [filters, setFilters] = useState<SearchFilters>({});
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("relevance");
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const activeFilters = countActiveFilters(filters);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 450);

    return () => clearTimeout(timer);
  }, [query]);

  const filtersKey = useMemo(() => JSON.stringify(filters), [filters]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function run() {
      setLoading(true);

      try {
        const response = await fetch("/api/search", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind, q: debouncedQuery, page, filters, sort }),
          signal: controller.signal,
          cache: "no-store",
        });
        const data = (await response.json().catch(() => ({}))) as
          | SearchResult
          | { error?: string };

        if (!active) {
          return;
        }

        if (!response.ok || !("items" in data)) {
          setError(
            "error" in data && data.error ? data.error : t.toast.loadFailed,
          );
          setLoading(false);
          return;
        }

        setResult(data as SearchResult);
        setError(null);
        setLoading(false);
      } catch (thrown) {
        if (!active || (thrown as Error).name === "AbortError") {
          return;
        }

        setError(t.toast.loadFailed);
        setLoading(false);
      }
    }

    void run();

    return () => {
      active = false;
      controller.abort();
    };
    // The filter object arrives inside the memo key, so one dependency is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, debouncedQuery, filtersKey, page, sort, t.toast.loadFailed]);

  function changeFilter(key: string, value: string | string[]) {
    setFilters((prev) => {
      const next = { ...prev };

      if (!value || (Array.isArray(value) && value.length === 0)) {
        delete next[key];
      } else {
        next[key] = value;
      }

      return next;
    });
    setPage(1);
  }

  function clearAll() {
    setQuery("");
    setDebouncedQuery("");
    setFilters({});
    setSort("relevance");
    setPage(1);
  }

  async function toggleFavourite(card: SearchCard) {
    const next = !card.favourite;

    setBusyId(card.id);
    setResult((prev) =>
      prev
        ? {
            ...prev,
            items: prev.items.map((item) =>
              item.id === card.id ? { ...item, favourite: next } : item,
            ),
          }
        : prev,
    );

    try {
      const response = await fetch("/api/favourites", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: card.kind, targetId: card.id }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        favourite?: boolean;
        error?: string;
      };

      if (!response.ok || typeof data.favourite !== "boolean") {
        throw new Error(data.error ?? "failed");
      }

      setResult((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((item) =>
                item.id === card.id
                  ? { ...item, favourite: data.favourite === true }
                  : item,
              ),
              spotlight: prev.spotlight.map((item) =>
                item.id === card.id
                  ? { ...item, favourite: data.favourite === true }
                  : item,
              ),
            }
          : prev,
      );

      toast.success(
        data.favourite ? t.toast.favouriteAdded : t.toast.favouriteRemoved,
      );
    } catch {
      setResult((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((item) =>
                item.id === card.id ? { ...item, favourite: card.favourite } : item,
              ),
              spotlight: prev.spotlight.map((item) =>
                item.id === card.id ? { ...item, favourite: card.favourite } : item,
              ),
            }
          : prev,
      );
      toast.error(t.toast.saveFailed);
    } finally {
      setBusyId(null);
    }
  }

  function goToPage(next: number) {
    setPage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const items = result?.items ?? [];

  return (
    <PageShell>
      <div className={`accent-scope accent-${kind}`}>
      <PageHeader eyebrow="Discover" title={meta.title} description={meta.description} />

      <nav
        aria-label="Profile types"
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5"
      >
        {SEARCH_KINDS.map((item) => {
          const Icon = KIND_ICON[item];
          const current = item === kind;

          return (
            <Link
              key={item}
              href={`/app/search/${item}`}
              className={`accent-${item} group flex items-center gap-3 rounded-2xl border px-3.5 py-3 transition-all duration-200 ${
                current
                  ? "accent-gradient border-transparent shadow-lift"
                  : "border-line bg-white hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent)_40%,transparent)] hover:shadow-soft"
              }`}
              aria-current={current ? "page" : undefined}
            >
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                  current ? "bg-white/20 text-[#ffffff]" : "accent-soft"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span
                className={`truncate text-[13.5px] font-semibold ${
                  current ? "text-[#ffffff]" : "text-ink"
                }`}
              >
                {SEARCH_KIND_META[item].label}
              </span>
            </Link>
          );
        })}
      </nav>

      <section className="relative mt-5 overflow-hidden rounded-card border border-[color-mix(in_srgb,var(--accent)_30%,transparent)] bg-[linear-gradient(120deg,color-mix(in_srgb,var(--accent)_14%,var(--color-white))_0%,var(--color-white)_55%,color-mix(in_srgb,var(--accent-2)_14%,var(--color-white))_100%)] p-4 shadow-soft sm:p-5">
        <div className="relative">
          <SearchIcon className="accent-text pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder={`Describe the ${meta.label.toLowerCase()} you need…`}
            aria-label={`Search ${meta.label}`}
            className="field h-[54px] border-[color-mix(in_srgb,var(--accent)_25%,transparent)] bg-white pl-11 pr-20 text-[14px] focus:border-[var(--accent)] focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_16%,transparent)]"
          />
          <span className="accent-gradient pointer-events-none absolute right-3 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.1em] shadow-soft">
            <SparklesIcon className="h-3 w-3" />
            AI
          </span>
        </div>
        <p className="mt-2.5 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-ink-soft">
          <SparklesIcon className="accent-text mt-0.5 h-3 w-3 shrink-0" />
          {result?.note ? result.note : kind === "campaign" ? AI_HINT.replace("profiles", "campaigns") : AI_HINT}
        </p>
      </section>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[252px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-6">
          <button
            type="button"
            className="btn btn-secondary btn-sm w-full lg:hidden"
            aria-expanded={showFilters}
            onClick={() => setShowFilters((open) => !open)}
          >
            Filters
            {activeFilters ? <span className="tag">{activeFilters}</span> : null}
          </button>

          <div
            className={`card mt-3 p-5 lg:mt-0 ${showFilters ? "block" : "hidden lg:block"}`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                <span className="accent-gradient grid h-7 w-7 place-items-center rounded-lg">
                  <SearchIcon className="h-3.5 w-3.5" />
                </span>
                Filters
                {activeFilters ? (
                  <span className="accent-soft rounded-full px-2 py-0.5 text-[10.5px] font-semibold">
                    {activeFilters}
                  </span>
                ) : null}
              </h2>
              {activeFilters ? (
                <button
                  type="button"
                  className="accent-text text-[11.5px] font-medium underline-offset-2 hover:underline"
                  onClick={clearAll}
                >
                  Clear all
                </button>
              ) : null}
            </div>

            {groups.map((group) => (
              <div key={group.title} className="mt-4 border-t border-line pt-4">
                <p className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
                  <span className="accent-gradient h-2 w-2 rounded-full" />
                  {group.title}
                </p>
                <div className="mt-3 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
                  {group.filters.map((filter) => (
                    <FilterControl
                      key={filter.key}
                      filter={filter}
                      value={filters[filter.key]}
                      onChange={(value) => changeFilter(filter.key, value)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </aside>

        <section>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] text-ink-soft">
              {loading && !result ? (
                t.app.loading
              ) : (
                <>
                  <span className="accent-text text-[15px] font-semibold">
                    {result?.total ?? 0}
                  </span>{" "}
                  {kind === "campaign"
                    ? (result?.total ?? 0) === 1 ? "campaign" : "campaigns"
                    : (result?.total ?? 0) === 1 ? "profile" : "profiles"}
                </>
              )}
              {result?.summary ? ` · ${result.summary}` : ""}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {activeFilters || query || sort !== "relevance" ? (
                <button
                  type="button"
                  className="accent-text text-[12px] font-medium hover:underline"
                  onClick={clearAll}
                >
                  Reset search
                </button>
              ) : null}
              <label className="flex items-center gap-2">
                <span className="meta-label">Sort by</span>
                <select
                  className="field w-auto min-w-[190px] border-[color-mix(in_srgb,var(--accent)_25%,transparent)] bg-white py-2 text-[12.5px] font-medium focus:border-[var(--accent)]"
                  value={sort}
                  onChange={(event) => {
                    setSort(event.target.value);
                    setPage(1);
                  }}
                >
                  {SORT_OPTIONS[kind].map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {error ? (
            <p role="alert" className="alert alert-error mt-4">
              {error}
            </p>
          ) : null}

          {loading && !items.length ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="h-64 animate-pulse rounded-card bg-mist/60"
                />
              ))}
            </div>
          ) : null}

          {!loading && !items.length && !error ? (
            <div className="mt-4">
              <EmptyState
                icon={<SearchIcon className="h-[18px] w-[18px]" />}
                title={kind === "campaign" ? "No campaign matches yet" : "No profile matches yet"}
                description={
                  kind === "campaign"
                    ? "Try one less filter, a lower budget, or describe the campaign in another way."
                    : "Try a wider follower range, one less filter, or describe the profile in another way."
                }
              />
            </div>
          ) : null}

          {result?.spotlight.length ? (
            <section aria-label="Spotlight" className={`accent-soft mt-4 rounded-card p-4 sm:p-5 ${loading ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h2 className="flex items-center gap-1.5 text-[14px] font-semibold"><SparklesIcon className="h-4 w-4" /> Spotlight</h2>
                <p className="text-[11.5px] text-ink-soft">Promoted · creators with Pro who match your search</p>
              </div>
              <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {result.spotlight.map((card) => <ProfileCard key={card.id} card={card} busy={busyId === card.id} onToggleFavourite={toggleFavourite} />)}
              </div>
            </section>
          ) : null}

          {items.length ? (
            <div
              className={`mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${
                loading ? "opacity-60" : ""
              }`}
              aria-busy={loading}
            >
              {items.map((card) => (
                <ProfileCard
                  key={`${card.kind}-${card.id}`}
                  card={card}
                  busy={busyId === card.id}
                  onToggleFavourite={toggleFavourite}
                />
              ))}
            </div>
          ) : null}

          {result && result.pageCount > 1 ? (
            <nav
              aria-label="Pages"
              className="mt-7 flex items-center justify-center gap-1.5"
            >
              <button
                type="button"
                className="icon-button"
                aria-label="Previous page"
                disabled={result.page <= 1}
                onClick={() => goToPage(result.page - 1)}
              >
                <ArrowLeftIcon className="h-4 w-4" />
              </button>

              {pageWindow(result.page, result.pageCount).map((number) => (
                <button
                  key={number}
                  type="button"
                  className={`h-9 min-w-9 rounded-full px-2 text-[12.5px] transition-colors ${
                    number === result.page
                      ? "accent-gradient font-semibold shadow-soft"
                      : "border border-line bg-cream text-ink-soft hover:border-moss hover:text-sage-dark"
                  }`}
                  aria-current={number === result.page ? "page" : undefined}
                  onClick={() => goToPage(number)}
                >
                  {number}
                </button>
              ))}

              <button
                type="button"
                className="icon-button"
                aria-label="Next page"
                disabled={result.page >= result.pageCount}
                onClick={() => goToPage(result.page + 1)}
              >
                <ArrowRightIcon className="h-4 w-4" />
              </button>
            </nav>
          ) : null}
        </section>
      </div>
      </div>
    </PageShell>
  );
}

function FilterControl({
  filter,
  value,
  onChange,
}: {
  filter: FilterDef;
  value: string | string[] | undefined;
  onChange: (value: string | string[]) => void;
}) {
  if (filter.type === "multi") {
    const selected = Array.isArray(value) ? value : value ? [value] : [];

    return (
      <div>
        <p className="field-label">
          <span>{filter.label}</span>
        </p>
        <MultiSelectDropdown
          options={filter.options}
          value={selected}
          onChange={onChange}
          label={filter.label}
        />
      </div>
    );
  }

  if (filter.type === "single") {
    return (
      <label className="block">
        <span className="field-label">
          <span>{filter.label}</span>
        </span>
        <select
          className="field"
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">Any</option>
          {filter.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <label className="block">
      <span className="field-label">
        <span>{filter.label}</span>
      </span>
      <input
        className="field"
        type={filter.type === "number" ? "number" : "text"}
        inputMode={filter.type === "number" ? "numeric" : "text"}
        min={filter.type === "number" ? 0 : undefined}
        placeholder={filter.placeholder}
        value={typeof value === "string" ? value : ""}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
