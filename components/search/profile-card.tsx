"use client";

import Link from "next/link";
import { BuildingIcon, HeartIcon, MapPinIcon, SparklesIcon } from "@/components/icons";
import { useSession } from "next-auth/react";
import { ProBadge } from "@/components/billing/shared";
import { BookButton } from "@/components/campaigns/book-button";
import { MessageButton } from "@/components/message-button";
import type { SearchCard } from "@/lib/search-types";

/** One search result. The whole card opens the profile; the heart saves it. */
export function ProfileCard({
  card,
  busy = false,
  onToggleFavourite,
}: {
  card: SearchCard;
  busy?: boolean;
  onToggleFavourite: (card: SearchCard) => void;
}) {
  const isCompany = card.kind === "brand" || card.kind === "agency" || card.kind === "campaign";
  const PlaceIcon = card.kind === "campaign" ? BuildingIcon : MapPinIcon;
  const initials = card.title.slice(0, 2).toUpperCase() || "C";
  const { data: session } = useSession();
  const isBrandViewer = session?.user?.role === "brand";
  const canBook = isBrandViewer && card.kind === "kol";
  const canInvite = isBrandViewer && (card.kind === "agency" || Boolean(card.agencyMember));

  return (
    <article
      className={`accent-${card.kind} card group relative flex h-full flex-col overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:border-[color-mix(in_srgb,var(--accent)_45%,transparent)] hover:shadow-lift`}
    >
      <Link
        href={`/app/search/${card.kind}/${card.id}`}
        className="absolute inset-0 z-0"
        aria-label={`Open ${card.title}`}
      />

      <div className="accent-gradient relative h-20 shrink-0 overflow-hidden">
        {card.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={card.coverUrl}
            alt=""
            className="h-full w-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div aria-hidden className="absolute inset-0">
            <div className="absolute -right-6 -top-10 h-28 w-28 rounded-full border-[14px] border-white/15" />
            <div className="absolute -bottom-12 left-10 h-24 w-24 rounded-full bg-white/15 blur-xl" />
          </div>
        )}

        {/* People can be messaged; company and campaign pages can't. */}
        {card.kind === "kol" || card.kind === "staff" ? (
          <div className="absolute right-14 top-3 z-10 flex gap-2">
            <MessageButton userId={card.id} name={card.title} variant="icon" />
          </div>
        ) : null}

        <button
          type="button"
          className={`absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full backdrop-blur transition-all ${
            card.favourite
              ? "bg-[#ffffff] text-[#f43f5e] shadow-lift"
              : "bg-black/15 text-[#ffffff] hover:scale-105 hover:bg-[#ffffff] hover:text-[#f43f5e]"
          }`}
          aria-pressed={card.favourite}
          aria-label={
            card.favourite
              ? `Remove ${card.title} from favourites`
              : `Save ${card.title} to favourites`
          }
          disabled={busy}
          onClick={() => onToggleFavourite(card)}
        >
          <HeartIcon
            className={`h-4 w-4 ${card.favourite ? "fill-current" : ""}`}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col px-5 pb-5">
        <div className="-mt-8 flex items-end justify-between gap-2">
          <span
            className={`accent-text relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden bg-[color-mix(in_srgb,var(--accent)_12%,var(--color-white))] text-[17px] font-bold shadow-soft ring-4 ring-white ${
              isCompany ? "rounded-2xl" : "rounded-full"
            }`}
          >
            {card.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={card.imageUrl}
                alt={card.title}
                className="h-full w-full bg-white object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              initials
            )}
          </span>
          <span className="accent-soft mb-1 shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em]">
            {card.badge}
          </span>
        </div>

        <h3 className="mt-3 flex min-w-0 items-center gap-2 text-[15.5px] font-semibold leading-snug text-ink">
          <span className="truncate">{card.title}</span>
          {card.pro ? <ProBadge /> : null}
        </h3>
        {card.subtitle ? (
          <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-ink-soft">
            {card.subtitle}
          </p>
        ) : null}

        {card.location ? (
          <p className="mt-2 flex items-center gap-1 truncate text-[12px] font-medium text-ink-faint">
            <PlaceIcon className="accent-text h-3.5 w-3.5 shrink-0" />
            {card.location}
          </p>
        ) : null}

        {card.tags.length ? (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {card.tags.map((tag) => (
              <li
                key={tag}
                className="rounded-full border border-line bg-cream px-2.5 py-1 text-[11px] font-medium text-ink-soft"
              >
                {tag}
              </li>
            ))}
          </ul>
        ) : null}

        {card.reason ? (
          <p className="accent-soft mt-3 flex items-start gap-1.5 rounded-xl px-2.5 py-2 text-[11.5px] leading-snug">
            <SparklesIcon className="mt-0.5 h-3 w-3 shrink-0" />
            <span className="line-clamp-2">{card.reason}</span>
          </p>
        ) : null}

        <dl className="mt-auto pt-4">
          <div className="grid grid-cols-3 divide-x divide-line rounded-2xl border border-line bg-cream py-2.5">
            {card.stats.map((stat) => (
              <div
                key={stat.label}
                className="flex min-w-0 flex-col-reverse px-2 text-center"
              >
                <dt className="mt-0.5 truncate text-[11px] font-medium text-ink-faint">
                  {stat.label}
                </dt>
                <dd className="accent-text truncate text-[15px] font-semibold leading-tight">
                  {stat.value}
                </dd>
              </div>
            ))}
          </div>
        </dl>

        {canBook ? <BookButton userId={card.id} username={card.title} label="Book" tone="book" /> : null}
        {canInvite ? (
          <BookButton
            {...(card.kind === "agency" ? { agencyId: card.id } : { userId: card.id })}
            username={card.title}
            label="Invite"
            tone="invite"
          />
        ) : null}
      </div>
    </article>
  );
}
