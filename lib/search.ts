import {
  OBJECTIVES,
  STATUS_META,
  daysUntil,
  formatDate,
  labelOf,
} from "@/lib/campaign-types";
import type { CompanyView } from "@/lib/company-types";
import { DEFAULT_CURRENCY, budgetLabel, currencyOf, roughSize } from "@/lib/money";
import { zoneOf } from "@/lib/zone";
import type { CampaignDocument } from "@/lib/db/campaigns";
import type { ProfileUser } from "@/lib/profile";
import type { SearchCard, SearchFilters } from "@/lib/search-types";

/* ------------------------------------------------------------------ */
/* Filter helpers                                                      */
/* ------------------------------------------------------------------ */

function values(filters: SearchFilters, key: string): string[] {
  const raw = filters[key];

  if (Array.isArray(raw)) {
    return raw.filter((item) => typeof item === "string" && item.length > 0);
  }

  if (typeof raw === "string" && raw.length > 0) {
    return [raw];
  }

  return [];
}

function text(filters: SearchFilters, key: string): string {
  return (values(filters, key)[0] ?? "").trim().toLowerCase();
}

function number(filters: SearchFilters, key: string): number | null {
  const raw = values(filters, key)[0];
  const parsed = Number(raw);

  return raw && Number.isFinite(parsed) ? parsed : null;
}

function hasAny(list: string[], wanted: string[]): boolean {
  return wanted.some((item) => list.includes(item));
}

function equal(value: string | undefined, wanted: string): boolean {
  return (value ?? "").toLowerCase() === wanted.toLowerCase();
}

function contains(value: string | undefined, wanted: string): boolean {
  return (value ?? "").toLowerCase().includes(wanted);
}

function inRange(value: number | null, min: number | null, max: number | null): boolean {
  if (min !== null && (value === null || value < min)) {
    return false;
  }

  if (max !== null && (value === null || value > max)) {
    return false;
  }

  return true;
}

/* ------------------------------------------------------------------ */
/* Matching                                                            */
/* ------------------------------------------------------------------ */

export function matchesProfileFilters(profile: ProfileUser, filters: SearchFilters): boolean {
  const kol = profile.kol;

  const location = text(filters, "location");
  if (location && !contains(profile.location, location)) {
    return false;
  }

  const status = text(filters, "status");
  if (status && !equal(profile.status, status)) {
    return false;
  }

  /* KOL filters. */
  const niches = values(filters, "niches");
  if (niches.length && !hasAny(kol?.niches ?? [], niches)) {
    return false;
  }

  const formats = values(filters, "contentFormats");
  if (formats.length && !hasAny(kol?.contentFormats ?? [], formats)) {
    return false;
  }

  const languages = values(filters, "languages");
  if (languages.length && !hasAny(kol?.languages ?? [], languages)) {
    return false;
  }

  const ages = values(filters, "audienceAges");
  if (ages.length && !hasAny(kol?.audienceAges ?? [], ages)) {
    return false;
  }

  const gender = text(filters, "gender");
  if (gender && !equal(kol?.gender, gender)) {
    return false;
  }

  const availability = text(filters, "availability");
  if (availability && !equal(kol?.availability, availability)) {
    return false;
  }

  const paymentType = text(filters, "paymentType");
  if (paymentType && !equal(kol?.paymentType, paymentType)) {
    return false;
  }

  const managed = text(filters, "managed");
  if (managed === "agency" && !kol?.agencyId) {
    return false;
  }

  if (managed === "independent" && kol?.agencyId) {
    return false;
  }

  const platform = text(filters, "platform");
  if (
    platform &&
    !(kol?.platforms ?? []).some((item) => item.platform.toLowerCase() === platform)
  ) {
    return false;
  }

  const minFollowers = number(filters, "minFollowers");
  const maxFollowers = number(filters, "maxFollowers");

  if (minFollowers !== null || maxFollowers !== null) {
    const total = (kol?.platforms ?? []).reduce(
      (sum, item) => sum + (item.followers ?? 0),
      0,
    );

    if (!inRange(total, minFollowers, maxFollowers)) {
      return false;
    }
  }

  const maxLeadTime = number(filters, "maxLeadTime");
  if (
    maxLeadTime !== null &&
    kol?.leadTimeDays !== null &&
    kol?.leadTimeDays !== undefined &&
    kol.leadTimeDays > maxLeadTime
  ) {
    return false;
  }

  /* Staff filters. */
  const jobs = values(filters, "jobs");
  if (jobs.length && !hasAny(profile.staff?.jobs ?? [], jobs)) {
    return false;
  }

  const company = text(filters, "company");
  if (
    company &&
    !(profile.staff?.workHistory ?? []).some((item) => contains(item.company, company))
  ) {
    return false;
  }

  return true;
}

export function matchesCompanyFilters(company: CompanyView, filters: SearchFilters): boolean {
  const location = text(filters, "location");
  if (location && !contains(company.address, location)) {
    return false;
  }

  const industries = values(filters, "industries");
  if (industries.length && !hasAny(company.industries, industries)) {
    return false;
  }

  const services = values(filters, "services");
  if (services.length && !hasAny(company.services, services)) {
    return false;
  }

  const pricing = values(filters, "pricingModels");
  if (pricing.length && !hasAny(company.pricingModels, pricing)) {
    return false;
  }

  const platform = text(filters, "platform");
  if (platform && !company.socials.some((item) => item.platform.toLowerCase() === platform)) {
    return false;
  }

  const store = text(filters, "store");
  if (store && !company.storeLinks.some((item) => item.platform.toLowerCase() === store)) {
    return false;
  }

  const foundedAfter = number(filters, "foundedAfter");
  if (foundedAfter !== null && (company.foundedYear === null || company.foundedYear < foundedAfter)) {
    return false;
  }

  const teamSizeMin = number(filters, "teamSizeMin");
  const teamSizeMax = number(filters, "teamSizeMax");

  if (teamSizeMin !== null || teamSizeMax !== null) {
    if (!inRange(company.teamSize, teamSizeMin, teamSizeMax)) {
      return false;
    }
  }

  return true;
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

export function compact(value: number): string {
  if (!value) {
    return "0";
  }

  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function baseCard(kind: SearchCard["kind"]): Pick<SearchCard, "favourite" | "score" | "reason"> {
  return { favourite: false, score: null, reason: "" };
}

export function profileCard(profile: ProfileUser): SearchCard {
  const role = profile.role;

  if (role === "kol") {
    const kol = profile.kol;
    const followers = (kol?.platforms ?? []).reduce(
      (sum, item) => sum + (item.followers ?? 0),
      0,
    );

    return {
      ...baseCard("kol"),
      id: profile.id,
      kind: "kol",
      title: profile.username,
      subtitle: profile.headline || profile.bio.slice(0, 120),
      imageUrl: profile.avatarUrl,
      coverUrl: kol?.coverUrl ?? "",
      location: profile.location,
      tags: (kol?.niches ?? []).slice(0, 3),
      stats: [
        { label: "Followers", value: followers ? compact(followers) : "—" },
        { label: "Platforms", value: String(kol?.platforms.length ?? 0) },
        { label: "Fields", value: String(kol?.niches.length ?? 0) },
      ],
      badge: "KOL / KOC",
      context: [
        profile.bio,
        `Platforms: ${(kol?.platforms ?? []).map((item) => item.platform).join(", ")}`,
        `Niches: ${(kol?.niches ?? []).join(", ")}`,
        `Formats: ${(kol?.contentFormats ?? []).join(", ")}`,
        `Audience ages: ${(kol?.audienceAges ?? []).join(", ")}`,
        `Languages: ${(kol?.languages ?? []).join(", ")}`,
        kol?.gender && kol.gender !== "hidden" ? `Gender: ${kol.gender}` : "",
        kol?.availability ? `Availability: ${kol.availability}` : "",
      ]
        .filter(Boolean)
        .join(". ")
        .slice(0, 600),
      sortKeys: {
        followers,
        views: (kol?.platforms ?? []).reduce((sum, item) => sum + (item.avgViews ?? 0), 0),
        engagement: engagementRate(kol?.platforms ?? []),
        platforms: kol?.platforms.length ?? 0,
        newest: Date.parse(profile.createdAt) || 0,
      },
    };
  }

  const staff = profile.staff;

  return {
    ...baseCard("staff"),
    id: profile.id,
    kind: "staff",
    title: profile.username,
    subtitle: profile.headline || (staff?.jobs ?? []).join(", "),
    imageUrl: profile.avatarUrl,
    coverUrl: "",
    location: profile.location,
    tags: (staff?.jobs ?? []).slice(0, 3),
    stats: [
      { label: "Companies", value: String(staff?.companyIds.length ?? 0) },
      { label: "Work", value: String(staff?.workHistory.length ?? 0) },
    ],
    badge: role === "agency" ? "Agency member" : "Brand member",
    agencyMember: role === "agency",
    context: [
      profile.bio,
      `Jobs: ${(staff?.jobs ?? []).join(", ")}`,
      `Work history: ${(staff?.workHistory ?? [])
        .map((item) => `${item.role} at ${item.company}`)
        .join("; ")}`,
    ]
      .filter(Boolean)
      .join(". ")
      .slice(0, 600),
    sortKeys: {
      experience: staff?.workHistory.length ?? 0,
      companies: staff?.companyIds.length ?? 0,
      newest: Date.parse(profile.createdAt) || 0,
    },
  };
}

export function companyCard(company: CompanyView): SearchCard {
  const isBrand = company.kind === "brand";

  return {
    ...baseCard(company.kind),
    id: company.id,
    kind: company.kind,
    title: company.name,
    subtitle: company.tagline,
    imageUrl: company.logoUrl,
    coverUrl: company.coverUrl,
    location: company.address,
    tags: (isBrand ? company.industries : company.services).slice(0, 3),
    stats: [
      { label: "Founded", value: company.foundedYear ? String(company.foundedYear) : "—" },
      { label: "Team", value: company.teamSize ? compact(company.teamSize) : "—" },
      { label: "Members", value: String(company.memberCount) },
    ],
    badge: isBrand ? "Brand" : "Agency",
    context: [
      company.description,
      isBrand
        ? `Industries: ${company.industries.join(", ")}. Target customers: ${company.targetAudience}`
        : `Services: ${company.services.join(", ")}. Pricing: ${company.pricingModels.join(", ")}`,
      `Channels: ${company.socials.map((item) => item.platform).join(", ")}`,
    ]
      .filter(Boolean)
      .join(". ")
      .slice(0, 600),
    sortKeys: {
      members: company.memberCount,
      team: company.teamSize ?? 0,
      foundedNew: company.foundedYear ?? 0,
      foundedOld: company.foundedYear ? -company.foundedYear : -Infinity,
      newest: Date.parse(company.createdAt) || 0,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Campaigns                                                           */
/* ------------------------------------------------------------------ */

export type CampaignFilterContext = {
  joined: Set<string>;
  applied: Set<string>;
};

/** Budget a partner may see. Hidden budgets never match a budget filter. */
function visibleBudget(document: CampaignDocument): number | null {
  const budget = document.fields.budget;
  return budget.visibility === "hidden" ? null : budget.total;
}

function isOpen(document: CampaignDocument): boolean {
  const f = document.fields;
  const deadline = daysUntil(f.timeline.applicationDeadline, zoneOf(f));
  return (
    (document.status === "recruiting" || document.status === "active") &&
    f.resources.acceptingApplications &&
    (deadline === null || deadline >= 0)
  );
}

export function matchesCampaignFilters(
  document: CampaignDocument,
  filters: SearchFilters,
  context: CampaignFilterContext,
): boolean {
  const f = document.fields;
  const id = document._id ? document._id.toString() : "";

  const relation = text(filters, "relation");
  if (relation === "open" && !isOpen(document)) return false;
  if (relation === "joined" && !context.joined.has(id)) return false;
  if (relation === "applied" && !context.applied.has(id)) return false;

  const partner = text(filters, "partnerType");
  if (partner && f.requirements.partnerTypes.length && !f.requirements.partnerTypes.includes(partner)) {
    return false;
  }

  const status = text(filters, "status");
  if (status && document.status !== status) return false;

  const objective = text(filters, "objective");
  if (objective && f.overview.objective !== objective) return false;

  const industries = values(filters, "industries");
  if (industries.length && !hasAny(f.overview.industries, industries)) return false;

  const platforms = values(filters, "platforms");
  if (platforms.length && !hasAny(f.content.platforms, platforms)) return false;

  const locations = values(filters, "locations");
  if (locations.length && !hasAny(f.audience.locations, locations)) return false;

  const currency = typeof filters.currency === "string" ? filters.currency : "";
  if (currency && currencyOf(f) !== currency) return false;

  const budgetMin = number(filters, "budgetMin");
  if (budgetMin !== null) {
    const budget = visibleBudget(document);
    if (budget === null || budget < budgetMin || currencyOf(f) !== (currency || DEFAULT_CURRENCY)) return false;
  }

  return true;
}

export function campaignCard(document: CampaignDocument): SearchCard {
  const f = document.fields;
  const deadline = daysUntil(f.timeline.applicationDeadline, zoneOf(f));
  const far = 8.64e15;
  const deadlineBadge =
    document.status === "recruiting" && deadline !== null && deadline >= 0 && deadline <= 7
      ? deadline === 0
        ? "Closes today"
        : `Closes in ${deadline}d`
      : STATUS_META[document.status].label;

  return {
    ...baseCard("campaign"),
    id: document._id ? document._id.toString() : "",
    kind: "campaign",
    title: f.overview.name,
    subtitle: f.overview.headline,
    imageUrl: document.brandSnapshot.logoUrl,
    coverUrl: f.overview.coverUrl,
    location: document.brandSnapshot.name,
    tags: [
      f.overview.objective ? labelOf(OBJECTIVES, f.overview.objective) : "",
      ...f.content.platforms,
    ]
      .filter(Boolean)
      .slice(0, 3),
    stats: [
      { label: "Budget", value: budgetLabel(f.budget.total, f.budget.visibility, currencyOf(f)).replace("Budget ", "") },
      { label: "Starts", value: f.timeline.startDate ? formatDate(f.timeline.startDate) : "—" },
      { label: "Members", value: String(document.members.length) },
    ],
    badge: deadlineBadge,
    context: [
      `Brand: ${document.brandSnapshot.name}`,
      f.overview.description,
      `Objective: ${f.overview.objective}. Industries: ${f.overview.industries.join(", ")}`,
      `Platforms: ${f.content.platforms.join(", ")}. Formats: ${f.content.deliverables.map((d) => d.format).join(", ")}`,
      `Looking for: ${f.requirements.partnerTypes.join(", ")}. Niches: ${f.requirements.niches.join(", ")}`,
      `Audience: ${f.audience.ageMin}-${f.audience.ageMax}, ${f.audience.locations.join(", ")}`,
      `Products: ${f.products.items.map((item) => item.name).join(", ")}`,
    ]
      .filter(Boolean)
      .join(". ")
      .slice(0, 700),
    sortKeys: {
      deadline: f.timeline.applicationDeadline ? -Date.parse(f.timeline.applicationDeadline) : -far,
      start: f.timeline.startDate ? -Date.parse(f.timeline.startDate) : -far,
      budget: roughSize(visibleBudget(document), currencyOf(f)),
      members: document.members.length,
      newest: document.publishedAt ? document.publishedAt.getTime() : 0,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Keyword ranking, used when AI is off or busy                        */
/* ------------------------------------------------------------------ */

/** Lower case, no Vietnamese accents: "Hồ Chí Minh" -> "ho chi minh". */
export function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

/** Text the keyword matcher scans. */
export function searchText(card: SearchCard): string {
  return normalize(
    [
      card.title,
      card.subtitle,
      card.badge,
      card.location,
      ...card.tags,
      card.context ?? "",
    ].join(" "),
  );
}

/** Edit distance, stopping early once it passes `limit`. */
function distance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) {
    return limit + 1;
  }

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);

  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    let best = i;

    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      best = Math.min(best, current[j]);
    }

    if (best > limit) {
      return limit + 1;
    }

    previous = current;
  }

  return previous[b.length];
}

/**
 * Keyword score that forgives typos and missing accents:
 * an exact word scores 2, a near miss ("skincre", "beuty") scores 1.
 */
export function keywordScore(card: SearchCard, query: string): number {
  const haystack = searchText(card);
  const words = new Set(haystack.split(/[^a-z0-9+#]+/).filter((word) => word.length > 1));
  const tokens = normalize(query)
    .split(/[^a-z0-9+#]+/)
    .filter((token) => token.length > 1);

  if (!tokens.length) {
    return 0;
  }

  let score = 0;

  for (const token of tokens) {
    if (words.has(token)) {
      score += 2;
      continue;
    }

    if (token.length >= 3 && haystack.includes(token)) {
      score += 1.5;
      continue;
    }

    const limit = token.length >= 7 ? 2 : token.length >= 4 ? 1 : 0;

    if (
      limit &&
      [...words].some(
        (word) =>
          distance(token, word, limit) <= limit ||
          /* A typo in the start of a longer word: "skinc" -> "skincare". */
          (word.length > token.length &&
            distance(token, word.slice(0, token.length), limit) <= limit - 1),
      )
    ) {
      score += 1;
    }
  }

  if (haystack.includes(normalize(query.trim()))) {
    score += 3;
  }

  return score;
}

/** Average (likes + comments) / followers across platforms, as a percentage. */
function engagementRate(
  platforms: { followers: number | null; avgLikes: number | null; avgComments: number | null }[],
): number {
  /* TikTok and YouTube do not show likes per post here, so they are left out. */
  const rated = platforms.filter((item) => (item.followers ?? 0) > 0 && item.avgLikes !== null);

  if (!rated.length) {
    return 0;
  }

  const total = rated.reduce(
    (sum, item) =>
      sum + ((item.avgLikes ?? 0) + (item.avgComments ?? 0)) / (item.followers as number),
    0,
  );

  return (total / rated.length) * 100;
}

/** Order cards by one sort option. "relevance" keeps the ranked order. */
export function sortCards(cards: SearchCard[], sort: string): SearchCard[] {
  if (sort === "relevance") {
    return cards;
  }

  if (sort === "name") {
    return [...cards].sort((a, b) =>
      a.title.localeCompare(b.title, "vi", { sensitivity: "base" }),
    );
  }

  return [...cards].sort(
    (a, b) => (b.sortKeys?.[sort] ?? -Infinity) - (a.sortKeys?.[sort] ?? -Infinity),
  );
}

/** Drop the server-only fields before a card leaves the API. */
export function publicCard(card: SearchCard): SearchCard {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { context, sortKeys, ...rest } = card;

  return rest;
}
