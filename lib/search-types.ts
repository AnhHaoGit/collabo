import {
  AGE_RANGES,
  AGENCY_PRICING_MODELS,
  AGENCY_SERVICES,
  AVAILABILITY_OPTIONS,
  COMPANY_INDUSTRIES,
  COMPANY_SOCIAL_PLATFORMS,
  CONTENT_FORMATS,
  GENDERS,
  LANGUAGES,
  NICHES,
  PAYMENT_TYPES,
  SOCIAL_PLATFORMS,
  STAFF_JOBS,
  STORE_PLATFORMS,
} from "@/lib/profile";
import {
  CAMPAIGN_INDUSTRIES,
  CAMPAIGN_PLATFORMS,
  OBJECTIVES,
  PARTNER_TYPES,
  TARGET_LOCATIONS,
} from "@/lib/campaign-types";
import { CURRENCY_OPTIONS } from "@/lib/money";

export const SEARCH_KINDS = ["kol", "staff", "brand", "agency", "campaign"] as const;

export type SearchKind = (typeof SEARCH_KINDS)[number];

/** Results per page. Four rows of three cards on a wide screen. */
export const SEARCH_PAGE_SIZE = 12;

export function isSearchKind(value: unknown): value is SearchKind {
  return typeof value === "string" && (SEARCH_KINDS as readonly string[]).includes(value);
}

export const SEARCH_KIND_META: Record<
  SearchKind,
  { label: string; title: string; description: string }
> = {
  kol: {
    label: "KOL / KOC",
    title: "KOL & KOC",
    description:
      "Find creators by niche, reach, audience and booking terms.",
  },
  staff: {
    label: "Members",
    title: "Brand & agency members",
    description: "Find the people who work inside brands and agencies.",
  },
  brand: {
    label: "Brands",
    title: "Brands",
    description: "Find brands by industry, channels, size and location.",
  },
  agency: {
    label: "Agencies",
    title: "Agencies",
    description: "Find agencies by service, pricing model, size and location.",
  },
  campaign: {
    label: "Campaigns",
    title: "Campaigns",
    description: "Find published brand campaigns by goal, platform, budget and dates.",
  },
};

export type SearchStat = { label: string; value: string };

/** One search result. Small enough to send to the AI model and to render as a card. */
export type SearchCard = {
  id: string;
  kind: SearchKind;
  title: string;
  subtitle: string;
  imageUrl: string;
  coverUrl: string;
  location: string;
  tags: string[];
  stats: SearchStat[];
  badge: string;
  favourite: boolean;
  score: number | null;
  reason: string;
  /** Creator cards: this creator has Pro. */
  pro?: boolean;
  /** Staff cards: the person works for an agency, so brands can invite them. */
  agencyMember?: boolean;
  /** Server only: longer text for the AI and keyword matcher. Removed before sending. */
  context?: string;
  /** Server only: raw numbers for sorting. Removed before sending. */
  sortKeys?: Record<string, number>;
};

/* ------------------------------------------------------------------ */
/* Sorting. Every page starts on "Best match".                         */
/* ------------------------------------------------------------------ */

export type SortOption = { value: string; label: string };

const BEST_MATCH: SortOption = { value: "relevance", label: "Best match" };
const NAME: SortOption = { value: "name", label: "Name A–Z" };
const NEWEST: SortOption = { value: "newest", label: "Newest on Collabo" };

export const SORT_OPTIONS: Record<SearchKind, readonly SortOption[]> = {
  kol: [
    BEST_MATCH,
    { value: "followers", label: "Most followers" },
    { value: "views", label: "Highest avg. views" },
    { value: "engagement", label: "Highest engagement" },
    { value: "platforms", label: "Most platforms" },
    NEWEST,
    NAME,
  ],
  staff: [
    BEST_MATCH,
    { value: "experience", label: "Most experience" },
    { value: "companies", label: "Most companies" },
    NEWEST,
    NAME,
  ],
  brand: [
    BEST_MATCH,
    { value: "members", label: "Most members on Collabo" },
    { value: "team", label: "Largest team" },
    { value: "foundedNew", label: "Founded: newest" },
    { value: "foundedOld", label: "Founded: oldest" },
    NEWEST,
    NAME,
  ],
  agency: [
    BEST_MATCH,
    { value: "members", label: "Most members on Collabo" },
    { value: "team", label: "Largest team" },
    { value: "foundedNew", label: "Founded: newest" },
    { value: "foundedOld", label: "Founded: oldest" },
    NEWEST,
    NAME,
  ],
  campaign: [
    BEST_MATCH,
    { value: "deadline", label: "Deadline: soonest" },
    { value: "start", label: "Starts: soonest" },
    { value: "budget", label: "Largest budget" },
    { value: "members", label: "Most members" },
    { value: "newest", label: "Newest published" },
    NAME,
  ],
};

export function isSortFor(kind: SearchKind, value: unknown): value is string {
  return (
    typeof value === "string" &&
    SORT_OPTIONS[kind].some((option) => option.value === value)
  );
}

export type SearchFilters = Record<string, string | string[]>;

export type SearchAiState = "on" | "off" | "fallback";

export type SearchResult = {
  kind: SearchKind;
  /** Creators with Pro who match the search. Shown on top of the first page, marked as promoted. */
  spotlight: SearchCard[];
  items: SearchCard[];
  total: number;
  page: number;
  pageCount: number;
  ai: SearchAiState;
  sort: string;
  summary: string;
  note: string;
};

/* ------------------------------------------------------------------ */
/* Filter definitions. The UI and the API read the same list.          */
/* ------------------------------------------------------------------ */

export type FilterDef =
  | {
      key: string;
      label: string;
      type: "multi";
      options: readonly string[];
    }
  | {
      key: string;
      label: string;
      type: "single";
      options: readonly { value: string; label: string }[];
    }
  | {
      key: string;
      label: string;
      type: "number";
      placeholder: string;
    }
  | {
      key: string;
      label: string;
      type: "text";
      placeholder: string;
    };

export type FilterGroup = {
  title: string;
  filters: FilterDef[];
};

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Not looking" },
] as const;

const PLATFORM_OPTIONS = SOCIAL_PLATFORMS.map((platform) => ({
  value: platform,
  label: platform,
}));

const COMPANY_PLATFORM_OPTIONS = COMPANY_SOCIAL_PLATFORMS.map((platform) => ({
  value: platform,
  label: platform,
}));

function labels(items: readonly { value: string; label: string }[]) {
  return items.map((item) => ({ value: item.value, label: item.label }));
}

export const FILTER_GROUPS: Record<SearchKind, FilterGroup[]> = {
  kol: [
    {
      title: "Profile",
      filters: [
        { key: "location", label: "Location", type: "text", placeholder: "Hanoi, Ho Chi Minh…" },
        { key: "gender", label: "Gender", type: "single", options: labels(GENDERS) },
        { key: "status", label: "Status", type: "single", options: labels(STATUS_OPTIONS) },
        {
          key: "managed",
          label: "Management",
          type: "single",
          options: [
            { value: "agency", label: "Managed by an agency" },
            { value: "independent", label: "Independent" },
          ],
        },
      ],
    },
    {
      title: "Content",
      filters: [
        { key: "niches", label: "Fields of work", type: "multi", options: NICHES },
        { key: "contentFormats", label: "Content formats", type: "multi", options: CONTENT_FORMATS },
        { key: "languages", label: "Languages", type: "multi", options: LANGUAGES },
        { key: "audienceAges", label: "Audience age", type: "multi", options: AGE_RANGES },
      ],
    },
    {
      title: "Reach and terms",
      filters: [
        { key: "minFollowers", label: "Min total followers", type: "number", placeholder: "10000" },
        { key: "maxFollowers", label: "Max total followers", type: "number", placeholder: "500000" },
        { key: "platform", label: "Platform", type: "single", options: PLATFORM_OPTIONS },
        {
          key: "availability",
          label: "Availability",
          type: "single",
          options: labels(AVAILABILITY_OPTIONS),
        },
        { key: "paymentType", label: "Payment type", type: "single", options: labels(PAYMENT_TYPES) },
        { key: "maxLeadTime", label: "Max lead time (days)", type: "number", placeholder: "14" },
      ],
    },
  ],
  staff: [
    {
      title: "Profile",
      filters: [
        { key: "location", label: "Location", type: "text", placeholder: "Hanoi, Ho Chi Minh…" },
        { key: "status", label: "Status", type: "single", options: labels(STATUS_OPTIONS) },
      ],
    },
    {
      title: "Work",
      filters: [
        { key: "jobs", label: "Current job", type: "multi", options: STAFF_JOBS },
        { key: "company", label: "Company name", type: "text", placeholder: "Glow Lab…" },
      ],
    },
  ],
  brand: [
    {
      title: "Business",
      filters: [
        { key: "industries", label: "Industries", type: "multi", options: COMPANY_INDUSTRIES },
        { key: "platform", label: "Social page", type: "single", options: COMPANY_PLATFORM_OPTIONS },
        { key: "store", label: "Store", type: "single", options: STORE_PLATFORMS.map((item) => ({ value: item, label: item })) },
      ],
    },
    {
      title: "Size and place",
      filters: [
        { key: "location", label: "Address or city", type: "text", placeholder: "Hanoi, Ho Chi Minh…" },
        { key: "foundedAfter", label: "Founded after", type: "number", placeholder: "2015" },
        { key: "teamSizeMin", label: "Min team size", type: "number", placeholder: "5" },
        { key: "teamSizeMax", label: "Max team size", type: "number", placeholder: "200" },
      ],
    },
  ],
  agency: [
    {
      title: "Services",
      filters: [
        { key: "services", label: "Services", type: "multi", options: AGENCY_SERVICES },
        { key: "pricingModels", label: "Pricing model", type: "multi", options: AGENCY_PRICING_MODELS },
        { key: "platform", label: "Social page", type: "single", options: COMPANY_PLATFORM_OPTIONS },
      ],
    },
    {
      title: "Size and place",
      filters: [
        { key: "location", label: "Address or city", type: "text", placeholder: "Hanoi, Ho Chi Minh…" },
        { key: "foundedAfter", label: "Founded after", type: "number", placeholder: "2015" },
        { key: "teamSizeMin", label: "Min team size", type: "number", placeholder: "5" },
        { key: "teamSizeMax", label: "Max team size", type: "number", placeholder: "200" },
      ],
    },
  ],
  campaign: [
    {
      title: "For you",
      filters: [
        {
          key: "relation",
          label: "Show",
          type: "single",
          options: [
            { value: "open", label: "Open to apply" },
            { value: "joined", label: "Joined" },
            { value: "applied", label: "Applied, waiting" },
          ],
        },
        { key: "partnerType", label: "Looking for", type: "single", options: labels(PARTNER_TYPES) },
      ],
    },
    {
      title: "Campaign",
      filters: [
        {
          key: "status",
          label: "Status",
          type: "single",
          options: [
            { value: "recruiting", label: "Recruiting" },
            { value: "active", label: "Running" },
            { value: "completed", label: "Completed" },
          ],
        },
        { key: "objective", label: "Main objective", type: "single", options: labels(OBJECTIVES) },
        { key: "industries", label: "Industry", type: "multi", options: CAMPAIGN_INDUSTRIES },
        { key: "platforms", label: "Platform", type: "multi", options: CAMPAIGN_PLATFORMS },
      ],
    },
    {
      title: "Budget and place",
      filters: [
        { key: "currency", label: "Budget currency", type: "single", options: CURRENCY_OPTIONS },
        { key: "budgetMin", label: "Min budget (VND if no currency is picked)", type: "number", placeholder: "50000000" },
        { key: "locations", label: "Audience area", type: "multi", options: TARGET_LOCATIONS },
      ],
    },
  ],
};

/** Count the filters that carry a value. */
export function countActiveFilters(filters: SearchFilters): number {
  return Object.values(filters).filter((value) =>
    Array.isArray(value) ? value.length > 0 : Boolean(value),
  ).length;
}
