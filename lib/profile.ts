import { LINK_EXAMPLE, parseSocialLink } from "@/lib/social-links";
import type { UserRole } from "@/lib/validation";

/* ------------------------------------------------------------------ */
/* Choice lists                                                        */
/* ------------------------------------------------------------------ */

export const SOCIAL_PLATFORMS = [
  "Instagram",
  "YouTube",
  "TikTok",
  "Facebook",
  "Threads",
] as const;

export const CONTENT_FORMATS = [
  "Short video",
  "Long video",
  "Photo post",
  "Story",
  "Livestream",
  "Podcast",
  "Blog article",
] as const;

export const NICHES = [
  "Beauty",
  "Skincare",
  "Fashion",
  "Food & Drink",
  "Travel",
  "Technology",
  "Gaming",
  "Fitness & Sport",
  "Parenting",
  "Home & Living",
  "Education",
  "Finance",
  "Automotive",
  "Pets",
  "Entertainment",
  "Music",
  "Lifestyle",
  "Health",
  "Photography",
  "Comedy",
  "DIY & Crafts",
  "Business",
  "Sustainability",
] as const;

export const LANGUAGES = [
  "Vietnamese",
  "English",
  "Japanese",
  "Korean",
  "Chinese (Mandarin)",
  "Chinese (Cantonese)",
  "Thai",
  "French",
  "Spanish",
  "German",
  "Italian",
  "Portuguese",
  "Russian",
  "Dutch",
  "Swedish",
  "Norwegian",
  "Danish",
  "Finnish",
  "Polish",
  "Czech",
  "Hungarian",
  "Romanian",
  "Greek",
  "Turkish",
  "Ukrainian",
  "Arabic",
  "Hebrew",
  "Hindi",
  "Indonesian",
  "Malay",
  "Filipino",
  "Khmer",
  "Lao",
  "Burmese",
  "Mongolian",
] as const;

export const AGE_RANGES = [
  "13-17",
  "18-24",
  "25-34",
  "35-44",
  "45-54",
  "55+",
] as const;

export const PAYMENT_TYPES = [
  { value: "commission", label: "Commission" },
  { value: "fixed", label: "Fixed fee" },
  { value: "hybrid", label: "Commission + fee" },
  { value: "negotiable", label: "Negotiable" },
] as const;

export const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "hidden", label: "Prefer not to say" },
] as const;

export const AVAILABILITY_OPTIONS = [
  { value: "open", label: "Open for bookings" },
  { value: "limited", label: "Limited slots" },
  { value: "closed", label: "Not taking bookings" },
] as const;

export const STAFF_JOBS = [
  "Founder / CEO",
  "Marketing manager",
  "Brand manager",
  "Campaign manager",
  "Account manager",
  "KOL manager",
  "Social media manager",
  "Content producer",
  "Data analyst",
  "Sales",
  "Other",
] as const;

export const COMPANY_INDUSTRIES = [
  "Beauty & Skincare",
  "Fashion & Apparel",
  "Food & Beverage",
  "Health & Wellness",
  "Home & Living",
  "Consumer Electronics",
  "Education",
  "Finance & Insurance",
  "Travel & Hospitality",
  "Automotive",
  "Pets",
  "Entertainment",
  "Retail",
  "E-commerce",
] as const;

export const AGENCY_SERVICES = [
  "KOL sourcing",
  "Campaign management",
  "Content production",
  "Livestream",
  "Reporting & analytics",
  "Media buying",
  "Creative strategy",
  "Event activation",
] as const;

export const AGENCY_PRICING_MODELS = [
  "% of campaign budget",
  "Fixed fee",
  "Per booking",
  "Monthly retainer",
  "Performance bonus",
] as const;

/** Platforms a brand or agency can link, the same way a creator links social pages. */
export const COMPANY_SOCIAL_PLATFORMS = [
  "Instagram",
  "YouTube",
  "TikTok",
  "Facebook",
  "Threads",
  "LinkedIn",
  "X",
  "Zalo",
  "Website",
] as const;

export const STORE_PLATFORMS = [
  "TikTok Shop",
  "Shopee",
  "Lazada",
  "Amazon",
  "Tiki",
  "Website store",
  "Other",
] as const;

export type Country = {
  code: string;
  dial: string;
  flag: string;
  name: string;
};

export const COUNTRIES: Country[] = [
  { code: "VN", dial: "+84", flag: "🇻🇳", name: "Vietnam" },
  { code: "US", dial: "+1", flag: "🇺🇸", name: "United States" },
  { code: "CA", dial: "+1", flag: "🇨🇦", name: "Canada" },
  { code: "GB", dial: "+44", flag: "🇬🇧", name: "United Kingdom" },
  { code: "IE", dial: "+353", flag: "🇮🇪", name: "Ireland" },
  { code: "FR", dial: "+33", flag: "🇫🇷", name: "France" },
  { code: "DE", dial: "+49", flag: "🇩🇪", name: "Germany" },
  { code: "IT", dial: "+39", flag: "🇮🇹", name: "Italy" },
  { code: "ES", dial: "+34", flag: "🇪🇸", name: "Spain" },
  { code: "PT", dial: "+351", flag: "🇵🇹", name: "Portugal" },
  { code: "NL", dial: "+31", flag: "🇳🇱", name: "Netherlands" },
  { code: "BE", dial: "+32", flag: "🇧🇪", name: "Belgium" },
  { code: "CH", dial: "+41", flag: "🇨🇭", name: "Switzerland" },
  { code: "AT", dial: "+43", flag: "🇦🇹", name: "Austria" },
  { code: "SE", dial: "+46", flag: "🇸🇪", name: "Sweden" },
  { code: "NO", dial: "+47", flag: "🇳🇴", name: "Norway" },
  { code: "DK", dial: "+45", flag: "🇩🇰", name: "Denmark" },
  { code: "FI", dial: "+358", flag: "🇫🇮", name: "Finland" },
  { code: "PL", dial: "+48", flag: "🇵🇱", name: "Poland" },
  { code: "CZ", dial: "+420", flag: "🇨🇿", name: "Czechia" },
  { code: "HU", dial: "+36", flag: "🇭🇺", name: "Hungary" },
  { code: "RO", dial: "+40", flag: "🇷🇴", name: "Romania" },
  { code: "GR", dial: "+30", flag: "🇬🇷", name: "Greece" },
  { code: "TR", dial: "+90", flag: "🇹🇷", name: "Turkey" },
  { code: "RU", dial: "+7", flag: "🇷🇺", name: "Russia" },
  { code: "UA", dial: "+380", flag: "🇺🇦", name: "Ukraine" },
  { code: "SG", dial: "+65", flag: "🇸🇬", name: "Singapore" },
  { code: "MY", dial: "+60", flag: "🇲🇾", name: "Malaysia" },
  { code: "ID", dial: "+62", flag: "🇮🇩", name: "Indonesia" },
  { code: "PH", dial: "+63", flag: "🇵🇭", name: "Philippines" },
  { code: "TH", dial: "+66", flag: "🇹🇭", name: "Thailand" },
  { code: "KH", dial: "+855", flag: "🇰🇭", name: "Cambodia" },
  { code: "LA", dial: "+856", flag: "🇱🇦", name: "Laos" },
  { code: "MM", dial: "+95", flag: "🇲🇲", name: "Myanmar" },
  { code: "BN", dial: "+673", flag: "🇧🇳", name: "Brunei" },
  { code: "CN", dial: "+86", flag: "🇨🇳", name: "China" },
  { code: "HK", dial: "+852", flag: "🇭🇰", name: "Hong Kong" },
  { code: "TW", dial: "+886", flag: "🇹🇼", name: "Taiwan" },
  { code: "JP", dial: "+81", flag: "🇯🇵", name: "Japan" },
  { code: "KR", dial: "+82", flag: "🇰🇷", name: "South Korea" },
  { code: "IN", dial: "+91", flag: "🇮🇳", name: "India" },
  { code: "PK", dial: "+92", flag: "🇵🇰", name: "Pakistan" },
  { code: "BD", dial: "+880", flag: "🇧🇩", name: "Bangladesh" },
  { code: "LK", dial: "+94", flag: "🇱🇰", name: "Sri Lanka" },
  { code: "NP", dial: "+977", flag: "🇳🇵", name: "Nepal" },
  { code: "AU", dial: "+61", flag: "🇦🇺", name: "Australia" },
  { code: "NZ", dial: "+64", flag: "🇳🇿", name: "New Zealand" },
  { code: "AE", dial: "+971", flag: "🇦🇪", name: "United Arab Emirates" },
  { code: "SA", dial: "+966", flag: "🇸🇦", name: "Saudi Arabia" },
  { code: "QA", dial: "+974", flag: "🇶🇦", name: "Qatar" },
  { code: "KW", dial: "+965", flag: "🇰🇼", name: "Kuwait" },
  { code: "IL", dial: "+972", flag: "🇮🇱", name: "Israel" },
  { code: "EG", dial: "+20", flag: "🇪🇬", name: "Egypt" },
  { code: "ZA", dial: "+27", flag: "🇿🇦", name: "South Africa" },
  { code: "NG", dial: "+234", flag: "🇳🇬", name: "Nigeria" },
  { code: "KE", dial: "+254", flag: "🇰🇪", name: "Kenya" },
  { code: "BR", dial: "+55", flag: "🇧🇷", name: "Brazil" },
  { code: "AR", dial: "+54", flag: "🇦🇷", name: "Argentina" },
  { code: "CL", dial: "+56", flag: "🇨🇱", name: "Chile" },
  { code: "CO", dial: "+57", flag: "🇨🇴", name: "Colombia" },
  { code: "MX", dial: "+52", flag: "🇲🇽", name: "Mexico" },
  { code: "PE", dial: "+51", flag: "🇵🇪", name: "Peru" },
];

/** Time zones people pick on their profile, with the country they belong to. */
export const TIMEZONE_OPTIONS: readonly { zone: string; country: string; city: string }[] = [
  { zone: "Pacific/Pago_Pago", country: "American Samoa", city: "Pago Pago" },
  { zone: "Pacific/Honolulu", country: "United States", city: "Honolulu" },
  { zone: "America/Anchorage", country: "United States", city: "Anchorage" },
  { zone: "America/Los_Angeles", country: "United States", city: "Los Angeles" },
  { zone: "America/Vancouver", country: "Canada", city: "Vancouver" },
  { zone: "America/Tijuana", country: "Mexico", city: "Tijuana" },
  { zone: "America/Denver", country: "United States", city: "Denver" },
  { zone: "America/Phoenix", country: "United States", city: "Phoenix" },
  { zone: "America/Chicago", country: "United States", city: "Chicago" },
  { zone: "America/Mexico_City", country: "Mexico", city: "Mexico City" },
  { zone: "America/Guatemala", country: "Guatemala", city: "Guatemala City" },
  { zone: "America/Costa_Rica", country: "Costa Rica", city: "San José" },
  { zone: "America/New_York", country: "United States", city: "New York" },
  { zone: "America/Toronto", country: "Canada", city: "Toronto" },
  { zone: "America/Bogota", country: "Colombia", city: "Bogotá" },
  { zone: "America/Lima", country: "Peru", city: "Lima" },
  { zone: "America/Panama", country: "Panama", city: "Panama City" },
  { zone: "America/Havana", country: "Cuba", city: "Havana" },
  { zone: "America/Caracas", country: "Venezuela", city: "Caracas" },
  { zone: "America/Santo_Domingo", country: "Dominican Republic", city: "Santo Domingo" },
  { zone: "America/Halifax", country: "Canada", city: "Halifax" },
  { zone: "America/Santiago", country: "Chile", city: "Santiago" },
  { zone: "America/La_Paz", country: "Bolivia", city: "La Paz" },
  { zone: "America/Asuncion", country: "Paraguay", city: "Asunción" },
  { zone: "America/Sao_Paulo", country: "Brazil", city: "São Paulo" },
  { zone: "America/Argentina/Buenos_Aires", country: "Argentina", city: "Buenos Aires" },
  { zone: "America/Montevideo", country: "Uruguay", city: "Montevideo" },
  { zone: "Atlantic/Azores", country: "Portugal", city: "Azores" },
  { zone: "Atlantic/Reykjavik", country: "Iceland", city: "Reykjavík" },
  { zone: "Europe/London", country: "United Kingdom", city: "London" },
  { zone: "Europe/Dublin", country: "Ireland", city: "Dublin" },
  { zone: "Europe/Lisbon", country: "Portugal", city: "Lisbon" },
  { zone: "Africa/Casablanca", country: "Morocco", city: "Casablanca" },
  { zone: "Africa/Accra", country: "Ghana", city: "Accra" },
  { zone: "Africa/Dakar", country: "Senegal", city: "Dakar" },
  { zone: "Europe/Paris", country: "France", city: "Paris" },
  { zone: "Europe/Berlin", country: "Germany", city: "Berlin" },
  { zone: "Europe/Madrid", country: "Spain", city: "Madrid" },
  { zone: "Europe/Rome", country: "Italy", city: "Rome" },
  { zone: "Europe/Amsterdam", country: "Netherlands", city: "Amsterdam" },
  { zone: "Europe/Brussels", country: "Belgium", city: "Brussels" },
  { zone: "Europe/Zurich", country: "Switzerland", city: "Zurich" },
  { zone: "Europe/Vienna", country: "Austria", city: "Vienna" },
  { zone: "Europe/Stockholm", country: "Sweden", city: "Stockholm" },
  { zone: "Europe/Oslo", country: "Norway", city: "Oslo" },
  { zone: "Europe/Copenhagen", country: "Denmark", city: "Copenhagen" },
  { zone: "Europe/Warsaw", country: "Poland", city: "Warsaw" },
  { zone: "Europe/Prague", country: "Czechia", city: "Prague" },
  { zone: "Europe/Budapest", country: "Hungary", city: "Budapest" },
  { zone: "Africa/Lagos", country: "Nigeria", city: "Lagos" },
  { zone: "Africa/Algiers", country: "Algeria", city: "Algiers" },
  { zone: "Europe/Athens", country: "Greece", city: "Athens" },
  { zone: "Europe/Helsinki", country: "Finland", city: "Helsinki" },
  { zone: "Europe/Kyiv", country: "Ukraine", city: "Kyiv" },
  { zone: "Europe/Bucharest", country: "Romania", city: "Bucharest" },
  { zone: "Asia/Jerusalem", country: "Israel", city: "Jerusalem" },
  { zone: "Africa/Cairo", country: "Egypt", city: "Cairo" },
  { zone: "Africa/Johannesburg", country: "South Africa", city: "Johannesburg" },
  { zone: "Europe/Istanbul", country: "Türkiye", city: "Istanbul" },
  { zone: "Europe/Moscow", country: "Russia", city: "Moscow" },
  { zone: "Asia/Riyadh", country: "Saudi Arabia", city: "Riyadh" },
  { zone: "Asia/Qatar", country: "Qatar", city: "Doha" },
  { zone: "Asia/Kuwait", country: "Kuwait", city: "Kuwait City" },
  { zone: "Asia/Baghdad", country: "Iraq", city: "Baghdad" },
  { zone: "Africa/Nairobi", country: "Kenya", city: "Nairobi" },
  { zone: "Africa/Addis_Ababa", country: "Ethiopia", city: "Addis Ababa" },
  { zone: "Asia/Tehran", country: "Iran", city: "Tehran" },
  { zone: "Asia/Dubai", country: "United Arab Emirates", city: "Dubai" },
  { zone: "Asia/Muscat", country: "Oman", city: "Muscat" },
  { zone: "Asia/Baku", country: "Azerbaijan", city: "Baku" },
  { zone: "Asia/Kabul", country: "Afghanistan", city: "Kabul" },
  { zone: "Asia/Karachi", country: "Pakistan", city: "Karachi" },
  { zone: "Asia/Tashkent", country: "Uzbekistan", city: "Tashkent" },
  { zone: "Asia/Kolkata", country: "India", city: "Kolkata / New Delhi" },
  { zone: "Asia/Colombo", country: "Sri Lanka", city: "Colombo" },
  { zone: "Asia/Kathmandu", country: "Nepal", city: "Kathmandu" },
  { zone: "Asia/Dhaka", country: "Bangladesh", city: "Dhaka" },
  { zone: "Asia/Almaty", country: "Kazakhstan", city: "Almaty" },
  { zone: "Asia/Yangon", country: "Myanmar", city: "Yangon" },
  { zone: "Asia/Ho_Chi_Minh", country: "Vietnam", city: "Ho Chi Minh City / Hà Nội" },
  { zone: "Asia/Bangkok", country: "Thailand", city: "Bangkok" },
  { zone: "Asia/Phnom_Penh", country: "Cambodia", city: "Phnom Penh" },
  { zone: "Asia/Vientiane", country: "Laos", city: "Vientiane" },
  { zone: "Asia/Jakarta", country: "Indonesia", city: "Jakarta" },
  { zone: "Asia/Singapore", country: "Singapore", city: "Singapore" },
  { zone: "Asia/Kuala_Lumpur", country: "Malaysia", city: "Kuala Lumpur" },
  { zone: "Asia/Manila", country: "Philippines", city: "Manila" },
  { zone: "Asia/Brunei", country: "Brunei", city: "Bandar Seri Begawan" },
  { zone: "Asia/Makassar", country: "Indonesia", city: "Bali / Makassar" },
  { zone: "Asia/Shanghai", country: "China", city: "Beijing / Shanghai" },
  { zone: "Asia/Hong_Kong", country: "Hong Kong", city: "Hong Kong" },
  { zone: "Asia/Macau", country: "Macau", city: "Macau" },
  { zone: "Asia/Taipei", country: "Taiwan", city: "Taipei" },
  { zone: "Asia/Ulaanbaatar", country: "Mongolia", city: "Ulaanbaatar" },
  { zone: "Australia/Perth", country: "Australia", city: "Perth" },
  { zone: "Asia/Tokyo", country: "Japan", city: "Tokyo" },
  { zone: "Asia/Seoul", country: "South Korea", city: "Seoul" },
  { zone: "Asia/Pyongyang", country: "North Korea", city: "Pyongyang" },
  { zone: "Asia/Jayapura", country: "Indonesia", city: "Jayapura" },
  { zone: "Australia/Darwin", country: "Australia", city: "Darwin" },
  { zone: "Australia/Adelaide", country: "Australia", city: "Adelaide" },
  { zone: "Australia/Brisbane", country: "Australia", city: "Brisbane" },
  { zone: "Australia/Sydney", country: "Australia", city: "Sydney / Melbourne" },
  { zone: "Pacific/Guam", country: "Guam", city: "Hagåtña" },
  { zone: "Pacific/Port_Moresby", country: "Papua New Guinea", city: "Port Moresby" },
  { zone: "Asia/Vladivostok", country: "Russia", city: "Vladivostok" },
  { zone: "Pacific/Noumea", country: "New Caledonia", city: "Nouméa" },
  { zone: "Pacific/Auckland", country: "New Zealand", city: "Auckland" },
  { zone: "Pacific/Fiji", country: "Fiji", city: "Suva" },
  { zone: "Pacific/Tongatapu", country: "Tonga", city: "Nukuʻalofa" },
  { zone: "Pacific/Kiritimati", country: "Kiribati", city: "Kiritimati" },
];

export const TIMEZONES = TIMEZONE_OPTIONS.map((item) => item.zone);

/** "+07:00" for a zone right now (follows daylight saving). */
export function utcOffset(zone: string, at: Date = new Date()): string {
  try {
    const part = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" })
      .formatToParts(at)
      .find((item) => item.type === "timeZoneName")?.value;
    const offset = part?.replace("GMT", "") ?? "";
    return offset || "+00:00";
  } catch {
    return "";
  }
}

function offsetMinutes(offset: string): number {
  const match = /^([+-])(\d{2}):(\d{2})$/.exec(offset);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? -minutes : minutes;
}

/** "(UTC+07:00) Vietnam — Ho Chi Minh City / Hà Nội" */
export function timezoneLabel(zone: string): string {
  const item = TIMEZONE_OPTIONS.find((option) => option.zone === zone);
  const offset = utcOffset(zone);
  const place = item ? `${item.country} — ${item.city}` : zone.replace(/_/g, " ");
  return offset ? `(UTC${offset}) ${place}` : place;
}

/** "Vietnam · UTC+07:00", short enough for a stat tile. */
export function timezoneShort(zone: string): string {
  const item = TIMEZONE_OPTIONS.find((option) => option.zone === zone);
  const offset = utcOffset(zone);
  const place = item?.country ?? zone.split("/").pop()?.replace(/_/g, " ") ?? zone;
  return offset ? `${place} · UTC${offset}` : place;
}

/** Select options sorted by UTC offset, then country. */
export function timezoneSelectOptions(): { value: string; label: string }[] {
  return TIMEZONE_OPTIONS.map((item) => ({ item, offset: offsetMinutes(utcOffset(item.zone)) }))
    .sort((a, b) => a.offset - b.offset || a.item.country.localeCompare(b.item.country))
    .map(({ item }) => ({ value: item.zone, label: timezoneLabel(item.zone) }));
}

export const COMPANY_KINDS = ["brand", "agency"] as const;

export type CompanyKind = (typeof COMPANY_KINDS)[number];

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type MediaKind = "image" | "video";

export type MediaItem = {
  kind: MediaKind;
  url: string;
  caption: string;
};

export type SocialStat = {
  platform: string;
  url: string;
  followers: number | null;
  avgLikes: number | null;
  avgViews: number | null;
  avgComments: number | null;
  postsPerWeek: number | null;
  updatedAt: string;
};

export type PressEntry = {
  title: string;
  source: string;
  url: string;
};

export type WorkEntry = {
  company: string;
  role: string;
  startYear: string;
  endYear: string;
  isCurrent: boolean;
};

export type StoreLink = {
  platform: string;
  url: string;
};

export type SocialLink = {
  platform: string;
  url: string;
};

export type KolFields = {
  coverUrl: string;
  gender: string;
  languages: string[];
  niches: string[];
  contentFormats: string[];
  audienceAges: string[];
  paymentType: string;
  agencyId: string;
  availability: string;
  leadTimeDays: number | null;
  rejectedIndustries: string[];
  platforms: SocialStat[];
  cvLinks: string[];
  press: PressEntry[];
  featured: MediaItem[];
};

export type StaffFields = {
  coverUrl: string;
  /** Current job titles, picked from STAFF_JOBS. */
  jobs: string[];
  /** Past and current companies, typed by the member. Text only. */
  workHistory: WorkEntry[];
  /**
   * Ids of the brand and agency profiles where this member is an admin or a
   * member. The system adds and removes these ids. The member never edits them.
   */
  companyIds: string[];
};

/** Every member has these fields. Creators and staff share this block. */
export type ProfileFields = {
  bio: string;
  headline: string;
  location: string;
  phone: string;
  phoneCountry: string;
  contactEmail: string;
  website: string;
  linkedinUrl: string;
  status: string;
  timezone: string;
  avatarUrl: string;
  kol?: KolFields;
  staff?: StaffFields;
};

export type ProfileUser = {
  id: string;
  username: string;
  email: string;
  role?: UserRole;
  provider: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
} & ProfileFields;

export type CompanyFields = {
  name: string;
  kind: CompanyKind;
  tagline: string;
  description: string;
  logoUrl: string;
  coverUrl: string;
  website: string;
  email: string;
  phone: string;
  phoneCountry: string;
  address: string;
  socials: SocialLink[];
  foundedYear: number | null;
  teamSize: number | null;
  /* Brand only */
  industries: string[];
  storeLinks: StoreLink[];
  targetAudience: string;
  productMedia: MediaItem[];
  /* Agency only */
  services: string[];
  pricingModels: string[];
};

/* ------------------------------------------------------------------ */
/* Limits                                                              */
/* ------------------------------------------------------------------ */

export const LIMITS = {
  bio: 800,
  headline: 90,
  location: 80,
  phone: 15,
  website: 300,
  contactEmail: 160,
  address: 200,
  tagline: 120,
  description: 2000,
  targetAudience: 600,
  mediaCaption: 80,
  pressTitle: 140,
  workCompany: 80,
  workRole: 60,
  tag: 40,
} as const;

/* ------------------------------------------------------------------ */
/* Empty builders                                                      */
/* ------------------------------------------------------------------ */

export function createEmptyKol(): KolFields {
  return {
    coverUrl: "",
    gender: "hidden",
    languages: [],
    niches: [],
    contentFormats: [],
    audienceAges: [],
    paymentType: "negotiable",
    agencyId: "",
    availability: "open",
    leadTimeDays: null,
    rejectedIndustries: [],
    platforms: [],
    cvLinks: [],
    press: [],
    featured: [],
  };
}

export function createEmptyStaff(): StaffFields {
  return { coverUrl: "", jobs: [], workHistory: [], companyIds: [] };
}

export function createEmptyProfile(): ProfileFields {
  return {
    bio: "",
    headline: "",
    location: "",
    phone: "",
    phoneCountry: "VN",
    contactEmail: "",
    website: "",
    linkedinUrl: "",
    status: "active",
    timezone: "Asia/Ho_Chi_Minh",
    avatarUrl: "",
    kol: createEmptyKol(),
    staff: createEmptyStaff(),
  };
}

export function createEmptyCompany(kind: CompanyKind = "brand"): CompanyFields {
  return {
    name: "",
    kind,
    tagline: "",
    description: "",
    logoUrl: "",
    coverUrl: "",
    website: "",
    email: "",
    phone: "",
    phoneCountry: "VN",
    address: "",
    socials: [],
    foundedYear: null,
    teamSize: null,
    industries: [],
    storeLinks: [],
    targetAudience: "",
    productMedia: [],
    services: [],
    pricingModels: [],
  };
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const URL_PATTERN = /^https?:\/\/\S+$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function countryByCode(code: string): Country {
  return COUNTRIES.find((item) => item.code === code) ?? COUNTRIES[0];
}

/** Split a stored international number back into a country and local digits. */
export function splitPhone(phone: string, phoneCountry: string) {
  const country = countryByCode(phoneCountry);
  const digits = phone.replace(/[^\d]/g, "");

  if (digits.startsWith(country.dial.replace("+", ""))) {
    return { country: country.code, digits: digits.slice(country.dial.length - 1) };
  }

  return { country: country.code, digits };
}

export function formatPhone(phone: string): string {
  return phone.trim();
}

function readText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function readNumber(value: unknown, max: number): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number(String(value).replace(/[^\d.]/g, ""));

  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return Math.min(Math.round(parsed), max);
}

function readUrl(
  value: unknown,
  label: string,
  maxLength = 300,
): { url: string } | { error: string } {
  const url = readText(value, maxLength);

  if (!url) {
    return { url: "" };
  }

  if (!URL_PATTERN.test(url)) {
    return {
      error: `${label} needs a full link that starts with http:// or https://.`,
    };
  }

  return { url };
}

function readEmail(value: unknown, label: string): { email: string } | { error: string } {
  const email = readText(value, LIMITS.contactEmail).toLowerCase();

  if (email && !EMAIL_PATTERN.test(email)) {
    return { error: `${label} is not a valid email address.` };
  }

  return { email };
}

function readTags(value: unknown, limit = 24): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of value) {
    const tag = readText(item, LIMITS.tag);

    if (!tag || seen.has(tag)) {
      continue;
    }

    seen.add(tag);
    result.push(tag);

    if (result.length >= limit) {
      break;
    }
  }

  return result;
}

function readObjectList(value: unknown, limit: number): Record<string, unknown>[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === "object" && !Array.isArray(item),
    )
    .slice(0, limit);
}

function readMedia(value: unknown, limit: number): MediaItem[] {
  const result: MediaItem[] = [];

  for (const item of readObjectList(value, limit)) {
    const url = readUrl(item.url, "A media file", 500);

    if ("error" in url) {
      return [];
    }

    if (!url.url) {
      continue;
    }

    result.push({
      kind: item.kind === "video" ? "video" : "image",
      url: url.url,
      caption: readText(item.caption, LIMITS.mediaCaption),
    });
  }

  return result;
}

function readPhone(input: Record<string, unknown>) {
  const country = countryByCode(readText(input.phoneCountry, 2));
  const digits = readText(input.phone, 20).replace(/[^\d]/g, "").slice(0, LIMITS.phone);

  return {
    phone: digits ? `${country.dial}${digits}` : "",
    phoneCountry: country.code,
  };
}

/* ------------------------------------------------------------------ */
/* Parsers                                                             */
/* ------------------------------------------------------------------ */

function parseKolFields(raw: unknown): { kol?: KolFields; error?: string } {
  if (raw === undefined || raw === null) {
    return { kol: undefined };
  }

  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "The creator details are not valid." };
  }

  const input = raw as Record<string, unknown>;
  const cover = readUrl(input.coverUrl, "Cover image", 500);

  if ("error" in cover) {
    return { error: cover.error };
  }

  const platforms: SocialStat[] = [];
  for (const item of readObjectList(input.platforms, 6)) {
    const url = readUrl(item.url, "A social link", 500);

    if ("error" in url) {
      return { error: url.error };
    }

    if (!url.url) {
      continue;
    }

    const platform = readText(item.platform, 30);
    const account = parseSocialLink(platform, url.url);

    if (!account) {
      return {
        error: LINK_EXAMPLE[platform]
          ? `This link is not a profile on ${platform}. Use one like ${LINK_EXAMPLE[platform]}`
          : "Choose a platform from the list.",
      };
    }

    if (platforms.some((other) => parseSocialLink(other.platform, other.url)?.key === account.key)) {
      return { error: `You added the same ${platform} account twice.` };
    }

    /* Only the link comes from the creator. The numbers are read from the account. */
    platforms.push({
      platform,
      url: url.url,
      followers: null,
      avgLikes: null,
      avgViews: null,
      avgComments: null,
      postsPerWeek: null,
      updatedAt: "",
    });
  }

  const cvLinks: string[] = [];
  for (const item of Array.isArray(input.cvLinks) ? input.cvLinks.slice(0, 10) : []) {
    const url = readUrl(item, "A CV link", 500);

    if ("error" in url) {
      return { error: url.error };
    }

    if (url.url) {
      cvLinks.push(url.url);
    }
  }

  const press: PressEntry[] = [];
  for (const item of readObjectList(input.press, 12)) {
    const url = readUrl(item.url, "A press link", 500);

    if ("error" in url) {
      return { error: url.error };
    }

    const title = readText(item.title, LIMITS.pressTitle);

    if (!title && !url.url) {
      continue;
    }

    press.push({ title, source: readText(item.source, 60), url: url.url });
  }

  const availability = readText(input.availability, 20);

  return {
    kol: {
      coverUrl: cover.url,
      gender: GENDERS.some((item) => item.value === input.gender)
        ? String(input.gender)
        : "hidden",
      languages: readTags(input.languages, 12),
      niches: readTags(input.niches),
      contentFormats: readTags(input.contentFormats, 12),
      audienceAges: readTags(input.audienceAges, 8),
      paymentType: PAYMENT_TYPES.some((item) => item.value === input.paymentType)
        ? String(input.paymentType)
        : "negotiable",
      /* Set by the system when an agency manages the creator. Never edited by the creator. */
      agencyId: readText(input.agencyId, 40),
      availability: AVAILABILITY_OPTIONS.some((item) => item.value === availability)
        ? availability
        : "open",
      leadTimeDays: readNumber(input.leadTimeDays, 365),
      rejectedIndustries: readTags(input.rejectedIndustries),
      platforms,
      cvLinks,
      press,
      featured: readMedia(input.featured, 12),
    },
  };
}

function readJobs(value: unknown): string[] {
  const allowed = new Set<string>(STAFF_JOBS);
  const seen = new Set<string>();
  const result: string[] = [];

  if (!Array.isArray(value)) {
    return result;
  }

  for (const item of value) {
    const job = readText(item, LIMITS.workRole);

    if (!allowed.has(job) || seen.has(job)) {
      continue;
    }

    seen.add(job);
    result.push(job);

    if (result.length >= 6) {
      break;
    }
  }

  return result;
}

function parseStaffFields(raw: unknown): { staff?: StaffFields; error?: string } {
  if (raw === undefined || raw === null) {
    return { staff: undefined };
  }

  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "The work details are not valid." };
  }

  const input = raw as Record<string, unknown>;
  const workHistory: WorkEntry[] = [];
  const cover = readUrl(input.coverUrl, "Cover image", 500);

  if ("error" in cover) {
    return { error: cover.error };
  }

  const jobs = readJobs(input.jobs);
  const legacyJob = readText(input.jobTitle, LIMITS.workRole);

  if (!jobs.length && (STAFF_JOBS as readonly string[]).includes(legacyJob)) {
    jobs.push(legacyJob);
  }

  for (const item of readObjectList(input.workHistory, 12)) {
    const company = readText(item.company, LIMITS.workCompany);

    if (!company) {
      continue;
    }

    workHistory.push({
      company,
      role: readText(item.role, LIMITS.workRole),
      startYear: readText(item.startYear, 4),
      endYear: readText(item.endYear, 4),
      isCurrent: item.isCurrent === true,
    });
  }

  return {
    staff: {
      coverUrl: cover.url,
      jobs,
      workHistory,
      /* System-owned list. updateUserProfile keeps the stored ids. */
      companyIds: [],
    },
  };
}

export function parseProfileFields(
  raw: unknown,
): { fields?: ProfileFields; error?: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "The profile data is not valid." };
  }

  const input = raw as Record<string, unknown>;

  const website = readUrl(input.website, "Website");
  if ("error" in website) {
    return { error: website.error };
  }

  const linkedin = readUrl(input.linkedinUrl, "LinkedIn link");
  if ("error" in linkedin) {
    return { error: linkedin.error };
  }

  const avatar = readUrl(input.avatarUrl, "Avatar image", 500);
  if ("error" in avatar) {
    return { error: avatar.error };
  }

  const contactEmail = readEmail(input.contactEmail, "The contact email");
  if ("error" in contactEmail) {
    return { error: contactEmail.error };
  }

  const phone = readPhone(input);
  const status = readText(input.status, 12);

  const fields: ProfileFields = {
    bio: readText(input.bio, LIMITS.bio),
    headline: readText(input.headline, LIMITS.headline),
    location: readText(input.location, LIMITS.location),
    phone: phone.phone,
    phoneCountry: phone.phoneCountry,
    contactEmail: contactEmail.email,
    website: website.url,
    linkedinUrl: linkedin.url,
    status: status === "inactive" ? "inactive" : "active",
    timezone: TIMEZONES.includes(readText(input.timezone, 60)) ? readText(input.timezone, 60) : "Asia/Ho_Chi_Minh",
    avatarUrl: avatar.url,
  };

  const kol = parseKolFields(input.kol);
  if (kol.error) {
    return { error: kol.error };
  }

  const staff = parseStaffFields(input.staff);
  if (staff.error) {
    return { error: staff.error };
  }

  if (kol.kol) {
    fields.kol = kol.kol;
  }

  if (staff.staff) {
    fields.staff = staff.staff;
  }

  return { fields };
}

export function parseCompanyFields(
  raw: unknown,
  fallbackKind?: CompanyKind,
): { fields?: CompanyFields; error?: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "The company data is not valid." };
  }

  const input = raw as Record<string, unknown>;
  const name = readText(input.name, 80);

  if (name.length < 2) {
    return { error: "Please enter the company name." };
  }

  const kind = input.kind;
  const resolvedKind: CompanyKind = kind === "brand" || kind === "agency" ? kind : fallbackKind ?? "brand";

  const website = readUrl(input.website, "Website");
  if ("error" in website) {
    return { error: website.error };
  }

  const logo = readUrl(input.logoUrl, "Logo image", 500);
  if ("error" in logo) {
    return { error: logo.error };
  }

  const cover = readUrl(input.coverUrl, "Cover image", 500);
  if ("error" in cover) {
    return { error: cover.error };
  }

  const email = readEmail(input.email, "The company email");
  if ("error" in email) {
    return { error: email.error };
  }

  const socials: SocialLink[] = [];
  for (const item of readObjectList(input.socials, 9)) {
    const url = readUrl(item.url, "A social link");

    if ("error" in url) {
      return { error: url.error };
    }

    if (!url.url) {
      continue;
    }

    socials.push({
      platform: readText(item.platform, 30) || "Website",
      url: url.url,
    });
  }

  const storeLinks: StoreLink[] = [];
  for (const item of readObjectList(input.storeLinks, 10)) {
    const url = readUrl(item.url, "A store link");

    if ("error" in url) {
      return { error: url.error };
    }

    if (url.url) {
      storeLinks.push({ platform: readText(item.platform, 30) || "Store", url: url.url });
    }
  }

  const phone = readPhone(input);

  return {
    fields: {
      name,
      kind: resolvedKind,
      tagline: readText(input.tagline, LIMITS.tagline),
      description: readText(input.description, LIMITS.description),
      logoUrl: logo.url,
      coverUrl: cover.url,
      website: website.url,
      email: email.email,
      phone: phone.phone,
      phoneCountry: phone.phoneCountry,
      address: readText(input.address, LIMITS.address),
      socials,
      foundedYear: readNumber(input.foundedYear, 2100),
      teamSize: readNumber(input.teamSize, 1_000_000),
      industries: readTags(input.industries),
      storeLinks,
      targetAudience: readText(input.targetAudience, LIMITS.targetAudience),
      productMedia: readMedia(input.productMedia, 12),
      services: readTags(input.services),
      pricingModels: readTags(input.pricingModels),
    },
  };
}
