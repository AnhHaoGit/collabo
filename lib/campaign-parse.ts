/**
 * Turns whatever the browser sent into clean campaign fields.
 * Never throws: unknown values fall back to empty ones. Publishing rules
 * live in `sectionIssues` so the form and the server agree.
 */
import {
  BUDGET_VISIBILITY,
  CAMPAIGN_INDUSTRIES,
  CAMPAIGN_PLATFORMS,
  COLLABORATION_TYPES,
  COMPENSATION_MODELS,
  CREATOR_LANGUAGES,
  CREATOR_NICHES,
  CREATOR_TIERS,
  DELIVERABLE_FORMATS,
  INCOME_LEVELS,
  LIMITS,
  MEASUREMENT_METHODS,
  MILESTONE_OWNERS,
  OBJECTIVES,
  PARTNER_TYPES,
  PRODUCT_CATEGORIES,
  PRODUCT_LINK_PLATFORMS,
  SAMPLE_RETURN,
  TARGET_GENDERS,
  TARGET_INTERESTS,
  TARGET_LOCATIONS,
  TONES,
  USAGE_RIGHTS,
  createEmptyCampaign,
  isDate,
  rowId,
  type CampaignFields,
} from "@/lib/campaign-types";
import { CURRENCY_CODES, DEFAULT_CURRENCY, isCurrency, roundMoney } from "@/lib/money";
import { TIMEZONES } from "@/lib/profile";
import { DEFAULT_ZONE } from "@/lib/zone";

type Raw = Record<string, unknown>;

const URL_PATTERN = /^https?:\/\/[^\s]+$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function obj(value: unknown): Raw {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Raw) : {};
}

function list(value: unknown, limit: number): Raw[] {
  return Array.isArray(value) ? value.slice(0, limit).map(obj) : [];
}

function text(value: unknown, max: number = LIMITS.shortText): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** Long text keeps its line breaks. */
function prose(value: unknown, max: number = LIMITS.longText): string {
  return typeof value === "string" ? value.replace(/\r\n/g, "\n").trim().slice(0, max) : "";
}

function num(value: unknown, max: number = LIMITS.money, decimals = false): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(typeof value === "string" ? value.replace(/[^\d.]/g, "") : value);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  const clamped = Math.min(parsed, max);
  return decimals ? Math.round(clamped * 100) / 100 : Math.round(clamped);
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function url(value: unknown): string {
  const link = text(value, LIMITS.url);
  return URL_PATTERN.test(link) ? link : "";
}

function date(value: unknown): string {
  const raw = text(value, 10);
  return isDate(raw) ? raw : "";
}

function id(value: unknown, prefix: string): string {
  const raw = text(value, 40);
  return /^[a-z0-9_]+$/i.test(raw) ? raw : rowId(prefix);
}

/** Free tags, trimmed and de-duplicated. */
function tags(value: unknown, limit: number = LIMITS.list, max: number = LIMITS.tag): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of value) {
    const tag = text(item, max);
    if (!tag || seen.has(tag.toLowerCase())) continue;
    seen.add(tag.toLowerCase());
    result.push(tag);
    if (result.length >= limit) break;
  }

  return result;
}

/** Only values from a fixed list. */
function pick(value: unknown, allowed: readonly string[], limit = 24): string[] {
  return tags(value, limit, 60).filter((item) => allowed.includes(item));
}

function one(value: unknown, allowed: readonly string[], fallback = ""): string {
  const raw = text(value, 60);
  return allowed.includes(raw) ? raw : fallback;
}

const values = (options: readonly { value: string }[]) => options.map((option) => option.value);

export function parseCampaignFields(input: unknown): CampaignFields {
  const raw = obj(input);
  const empty = createEmptyCampaign();

  const o = obj(raw.overview);
  const g = obj(raw.goals);
  const a = obj(raw.audience);
  const r = obj(raw.requirements);
  const c = obj(raw.content);
  const b = obj(raw.budget);
  const t = obj(raw.timeline);
  const res = obj(raw.resources);

  const currency = one(o.currency, CURRENCY_CODES, DEFAULT_CURRENCY);
  const amount = (value: unknown) => {
    const read = num(value, LIMITS.money, true);
    return read === null ? null : roundMoney(read, currency);
  };

  const ageMin = num(a.ageMin, 65) ?? empty.audience.ageMin;
  const ageMax = num(a.ageMax, 65) ?? empty.audience.ageMax;

  return {
    overview: {
      name: text(o.name, LIMITS.name),
      headline: text(o.headline, LIMITS.headline),
      coverUrl: url(o.coverUrl),
      objective: one(o.objective, values(OBJECTIVES)),
      secondaryObjectives: pick(o.secondaryObjectives, values(OBJECTIVES)).filter(
        (item) => item !== text(o.objective, 60),
      ),
      industries: pick(o.industries, CAMPAIGN_INDUSTRIES),
      collaborationTypes: pick(o.collaborationTypes, COLLABORATION_TYPES),
      description: prose(o.description, LIMITS.description),
      tags: tags(o.tags, 12),
      currency,
      timezone: one(o.timezone, TIMEZONES, DEFAULT_ZONE),
    },
    products: {
      items: list(obj(raw.products).items, LIMITS.products).map((p) => ({
        id: id(p.id, "p"),
        name: text(p.name, 120),
        category: one(p.category, PRODUCT_CATEGORIES),
        description: prose(p.description, 1200),
        sellingPoints: tags(p.sellingPoints, 5, 120),
        price: amount(p.price),
        links: list(p.links, 6)
          .map((link) => ({
            platform: one(link.platform, PRODUCT_LINK_PLATFORMS, "Other"),
            url: url(link.url),
          }))
          .filter((link) => link.url),
        media: list(p.media, LIMITS.media)
          .map((item) => ({
            kind: item.kind === "video" ? ("video" as const) : ("image" as const),
            url: url(item.url),
            caption: text(item.caption, 80),
          }))
          .filter((item) => item.url),
        sampleProvided: bool(p.sampleProvided, false),
        sampleReturn: one(p.sampleReturn, values(SAMPLE_RETURN), "keep"),
        sampleQuantity: num(p.sampleQuantity, 100_000),
      })),
    },
    goals: {
      kpis: (() => {
        const kpis = list(g.kpis, LIMITS.kpis).map((k) => ({
          id: id(k.id, "k"),
          metric: text(k.metric, 60),
          target: num(k.target, LIMITS.money, true),
          unit: isCurrency(k.unit) ? currency : text(k.unit, 20),
          primary: bool(k.primary, false),
        }));
        /* At most one primary KPI. */
        let seen = false;
        return kpis.map((kpi) => {
          const primary = kpi.primary && !seen;
          if (primary) seen = true;
          return { ...kpi, primary };
        });
      })(),
      measurement: pick(g.measurement, MEASUREMENT_METHODS),
      successDefinition: prose(g.successDefinition, 600),
    },
    audience: {
      ageMin: Math.max(13, Math.min(ageMin, ageMax)),
      ageMax: Math.max(ageMin, ageMax),
      gender: one(a.gender, values(TARGET_GENDERS), "all"),
      locations: pick(a.locations, TARGET_LOCATIONS),
      interests: tags(a.interests, 16).filter(
        (item) => (TARGET_INTERESTS as readonly string[]).includes(item) || item.length <= 30,
      ),
      incomeLevels: pick(a.incomeLevels, INCOME_LEVELS),
      persona: prose(a.persona, 800),
      painPoints: prose(a.painPoints, 800),
    },
    requirements: {
      partnerTypes: pick(r.partnerTypes, values(PARTNER_TYPES)),
      tiers: pick(r.tiers, values(CREATOR_TIERS)),
      minFollowers: num(r.minFollowers, 1_000_000_000),
      minEngagementRate: num(r.minEngagementRate, 100, true),
      niches: pick(r.niches, CREATOR_NICHES),
      creatorCount: num(r.creatorCount, 10_000),
      locations: pick(r.locations, TARGET_LOCATIONS),
      languages: pick(r.languages, CREATOR_LANGUAGES),
      exclusivityDays: num(r.exclusivityDays, 3650),
      competitors: tags(r.competitors, 10, 60),
      usageRights: one(r.usageRights, values(USAGE_RIGHTS), "none"),
      usageMonths: num(r.usageMonths, 120),
    },
    content: {
      platforms: pick(c.platforms, CAMPAIGN_PLATFORMS),
      deliverables: list(c.deliverables, LIMITS.deliverables).map((d) => ({
        id: id(d.id, "d"),
        platform: one(d.platform, CAMPAIGN_PLATFORMS),
        format: one(d.format, DELIVERABLE_FORMATS),
        quantity: num(d.quantity, 1000),
        notes: text(d.notes, 200),
      })),
      keyMessage: text(c.keyMessage, 200),
      brief: prose(c.brief, LIMITS.description),
      tones: pick(c.tones, TONES),
      dos: tags(c.dos, 12, 160),
      donts: tags(c.donts, 12, 160),
      hashtags: tags(c.hashtags, 15, 60).map((tag) => (tag.startsWith("#") ? tag : `#${tag}`)),
      mentions: tags(c.mentions, 10, 60).map((tag) => (tag.startsWith("@") ? tag : `@${tag}`)),
      references: tags(c.references, 8, LIMITS.url).filter((link) => URL_PATTERN.test(link)),
      draftReview: bool(c.draftReview, true),
      maxRevisions: num(c.maxRevisions, 10),
      adDisclosure: bool(c.adDisclosure, true),
    },
    budget: {
      total: amount(b.total),
      visibility: one(b.visibility, values(BUDGET_VISIBILITY), "range"),
      compensationModel: one(b.compensationModel, values(COMPENSATION_MODELS)),
      feeMin: amount(b.feeMin),
      feeMax: amount(b.feeMax),
      commissionRate: num(b.commissionRate, 100, true),
      allocation: list(b.allocation, 8).map((line) => ({
        id: id(line.id, "b"),
        label: text(line.label, 60),
        amount: amount(line.amount),
      })),
      paymentTerms: prose(b.paymentTerms, 1000),
      paymentStages: list(b.paymentStages, 6).map((stage) => ({
        id: id(stage.id, "s"),
        label: text(stage.label, 80),
        percent: num(stage.percent, 100),
        due: text(stage.due, 80),
      })),
    },
    timeline: {
      applicationDeadline: date(t.applicationDeadline),
      startDate: date(t.startDate),
      endDate: date(t.endDate),
      estimated: bool(t.estimated, true),
      milestones: list(t.milestones, LIMITS.milestones).map((m) => ({
        id: id(m.id, "m"),
        name: text(m.name, 100),
        date: date(m.date),
        owner: one(m.owner, MILESTONE_OWNERS, "Brand"),
        notes: text(m.notes, 200),
      })),
    },
    resources: {
      files: list(res.files, LIMITS.files)
        .map((file) => ({
          id: id(file.id, "f"),
          name: text(file.name, 120) || "File",
          url: url(file.url),
          size: num(file.size, 100 * 1024 * 1024) ?? 0,
          type: text(file.type, 80),
          access: file.access === "members" ? ("members" as const) : ("public" as const),
        }))
        .filter((file) => file.url),
      contactUserId: text(res.contactUserId, 40),
      contactEmail: (() => {
        const email = text(res.contactEmail, 120).toLowerCase();
        return EMAIL_PATTERN.test(email) ? email : "";
      })(),
      contactPhone: text(res.contactPhone, 30),
      contactZalo: text(res.contactZalo, 60),
      visibility: res.visibility === "brand_only" ? "brand_only" : "public",
      acceptingApplications: bool(res.acceptingApplications, true),
      applicationQuestions: tags(res.applicationQuestions, LIMITS.questions, 200),
      internalNotes: prose(res.internalNotes, 2000),
    },
  };
}

/** Copy of the fields with everything only members may read removed. */
export function stripPrivateFields(fields: CampaignFields): CampaignFields {
  return {
    ...fields,
    budget: {
      ...fields.budget,
      total: fields.budget.visibility === "exact" ? fields.budget.total : null,
      allocation: [],
      paymentTerms: "",
      paymentStages: [],
    },
    resources: {
      ...fields.resources,
      files: fields.resources.files.filter((file) => file.access === "public"),
      internalNotes: "",
    },
  };
}
