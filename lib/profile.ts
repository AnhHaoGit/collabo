import type { UserRole } from "@/lib/validation";

export const SOCIAL_PLATFORMS = [
  "TikTok",
  "Instagram",
  "YouTube",
  "Facebook",
  "Threads",
  "Lemon8",
  "X",
  "Shopee Video",
  "Website",
] as const;

export const COMPANY_KINDS = ["brand", "agency"] as const;

export type CompanyKind = (typeof COMPANY_KINDS)[number];

export type SocialLink = {
  platform: string;
  url: string;
};

export type CampaignEntry = {
  name: string;
  brand: string;
  year: string;
};

export type VideoEntry = {
  title: string;
  url: string;
};

export type PressEntry = {
  title: string;
  source: string;
  url: string;
};

export type KolFields = {
  followers: number | null;
  niches: string[];
  socialLinks: SocialLink[];
  campaigns: CampaignEntry[];
  videos: VideoEntry[];
  press: PressEntry[];
};

export type ProfileFields = {
  displayName: string;
  headline: string;
  bio: string;
  location: string;
  phone: string;
  contactEmail: string;
  website: string;
  companyName: string;
  companyRole: string;
  avatarUrl: string;
  kol?: KolFields;
};

export type ProfileUser = {
  id: string;
  username: string;
  email: string;
  role?: UserRole;
  createdAt: string;
} & ProfileFields;

export type CompanyFields = {
  name: string;
  kind: CompanyKind;
  industry: string;
  tagline: string;
  description: string;
  website: string;
  email: string;
  phone: string;
  address: string;
  logoUrl: string;
};

const URL_PATTERN = /^https?:\/\/\S+$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function createEmptyKol(): KolFields {
  return {
    followers: null,
    niches: [],
    socialLinks: [{ platform: "TikTok", url: "" }],
    campaigns: [],
    videos: [],
    press: [],
  };
}

function readText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function readUrl(
  value: unknown,
  label: string,
): { url: string } | { error: string } {
  const url = readText(value, 500);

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

function parseKolFields(raw: unknown): { kol?: KolFields; error?: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "The creator details are not valid." };
  }

  const input = raw as Record<string, unknown>;

  let followers: number | null = null;
  const rawFollowers =
    input.followers === null || input.followers === undefined
      ? ""
      : String(input.followers).trim();

  if (rawFollowers) {
    const parsed = Number(rawFollowers.replace(/[^\d.]/g, ""));

    if (!Number.isFinite(parsed) || parsed < 0) {
      return { error: "Follower count must be a number of 0 or more." };
    }

    followers = Math.round(parsed);
  }

  const niches = Array.isArray(input.niches)
    ? input.niches
        .map((item) => readText(item, 30))
        .filter(Boolean)
        .slice(0, 12)
    : [];

  const socialLinks: SocialLink[] = [];
  for (const item of readObjectList(input.socialLinks, 12)) {
    const url = readUrl(item.url, "A social link");
    if ("error" in url) {
      return { error: url.error };
    }
    if (!url.url) {
      continue;
    }
    socialLinks.push({
      platform: readText(item.platform, 30) || "Social",
      url: url.url,
    });
  }

  const campaigns: CampaignEntry[] = [];
  for (const item of readObjectList(input.campaigns, 20)) {
    const name = readText(item.name, 90);
    if (!name) {
      continue;
    }
    campaigns.push({
      name,
      brand: readText(item.brand, 60),
      year: readText(item.year, 20),
    });
  }

  const videos: VideoEntry[] = [];
  for (const item of readObjectList(input.videos, 12)) {
    const title = readText(item.title, 90);
    const url = readUrl(item.url, "A sample video");
    if ("error" in url) {
      return { error: url.error };
    }
    if (!url.url) {
      continue;
    }
    videos.push({ title, url: url.url });
  }

  const press: PressEntry[] = [];
  for (const item of readObjectList(input.press, 12)) {
    const title = readText(item.title, 120);
    const url = readUrl(item.url, "A press link");
    if ("error" in url) {
      return { error: url.error };
    }
    if (!title && !url.url) {
      continue;
    }
    press.push({
      title,
      source: readText(item.source, 60),
      url: url.url,
    });
  }

  return {
    kol: { followers, niches, socialLinks, campaigns, videos, press },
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

  const avatar = readUrl(input.avatarUrl, "Avatar image link");
  if ("error" in avatar) {
    return { error: avatar.error };
  }

  const contactEmail = readText(input.contactEmail, 160).toLowerCase();
  if (contactEmail && !EMAIL_PATTERN.test(contactEmail)) {
    return { error: "The contact email is not valid." };
  }

  const fields: ProfileFields = {
    displayName: readText(input.displayName, 60),
    headline: readText(input.headline, 90),
    bio: readText(input.bio, 800),
    location: readText(input.location, 80),
    phone: readText(input.phone, 40),
    contactEmail,
    website: website.url,
    companyName: readText(input.companyName, 80),
    companyRole: readText(input.companyRole, 80),
    avatarUrl: avatar.url,
  };

  if (input.kol !== undefined) {
    const kol = parseKolFields(input.kol);
    if (kol.error) {
      return { error: kol.error };
    }
    fields.kol = kol.kol;
  }

  return { fields };
}

export function parseCompanyFields(
  raw: unknown,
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
  if (kind !== "brand" && kind !== "agency") {
    return { error: "Choose if this company is a brand or an agency." };
  }

  const website = readUrl(input.website, "Website");
  if ("error" in website) {
    return { error: website.error };
  }

  const logo = readUrl(input.logoUrl, "Logo image link");
  if ("error" in logo) {
    return { error: logo.error };
  }

  const email = readText(input.email, 160).toLowerCase();
  if (email && !EMAIL_PATTERN.test(email)) {
    return { error: "The company email is not valid." };
  }

  return {
    fields: {
      name,
      kind,
      industry: readText(input.industry, 60),
      tagline: readText(input.tagline, 120),
      description: readText(input.description, 800),
      website: website.url,
      email,
      phone: readText(input.phone, 40),
      address: readText(input.address, 160),
      logoUrl: logo.url,
    },
  };
}
