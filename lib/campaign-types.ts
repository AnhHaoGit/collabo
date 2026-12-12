/**
 * Campaign data shared by the browser and the server: choice lists, field
 * types, section rules and the shapes the API returns.
 */
import { COMPANY_INDUSTRIES, NICHES, LANGUAGES, STORE_PLATFORMS } from "@/lib/profile";

/* ------------------------------------------------------------------ */
/* Choice lists                                                        */
/* ------------------------------------------------------------------ */

type Option = { value: string; label: string };

export const CAMPAIGN_STATUSES = [
  "draft",
  "recruiting",
  "active",
  "completed",
  "cancelled",
] as const;

export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const STATUS_META: Record<
  CampaignStatus,
  { label: string; tone: "muted" | "accent" | "good" | "done" | "bad"; hint: string }
> = {
  draft: { label: "Draft", tone: "muted", hint: "Only your brand can see it." },
  recruiting: { label: "Recruiting", tone: "accent", hint: "Published and taking applications." },
  active: { label: "Running", tone: "good", hint: "Content is being made and posted." },
  completed: { label: "Completed", tone: "done", hint: "The campaign has ended." },
  cancelled: { label: "Cancelled", tone: "bad", hint: "Stopped before the end." },
};

/** Statuses a lead can move a published campaign to. */
export const PUBLISHED_STATUSES: CampaignStatus[] = [
  "recruiting",
  "active",
  "completed",
  "cancelled",
];

export const OBJECTIVES: readonly Option[] = [
  { value: "awareness", label: "Brand awareness" },
  { value: "launch", label: "Product launch" },
  { value: "sales", label: "Sales & conversion" },
  { value: "engagement", label: "Engagement" },
  { value: "followers", label: "Grow followers" },
  { value: "leads", label: "Leads & sign-ups" },
  { value: "traffic", label: "Traffic to store" },
  { value: "other", label: "Other" },
];

export const COLLABORATION_TYPES = [
  "Paid post",
  "Product seeding",
  "Affiliate / commission",
  "Livestream selling",
  "UGC",
  "Event",
  "Hybrid",
] as const;

export const CAMPAIGN_INDUSTRIES = COMPANY_INDUSTRIES;
export const PRODUCT_CATEGORIES = COMPANY_INDUSTRIES;
export const PRODUCT_LINK_PLATFORMS = STORE_PLATFORMS;

export const SAMPLE_RETURN: readonly Option[] = [
  { value: "keep", label: "Creator keeps it" },
  { value: "return", label: "Return after the campaign" },
];

export const KPI_METRICS = [
  "Reach",
  "Impressions",
  "Views",
  "Engagement rate",
  "Clicks",
  "Orders",
  "Revenue",
  "New followers",
] as const;

export const KPI_UNITS = ["people", "views", "%", "clicks", "orders", "VND", "followers"] as const;

export const MEASUREMENT_METHODS = [
  "Discount code",
  "Affiliate link",
  "UTM link",
  "Creator report",
  "Platform analytics",
] as const;

export const TARGET_GENDERS: readonly Option[] = [
  { value: "all", label: "Everyone" },
  { value: "female", label: "Mostly women" },
  { value: "male", label: "Mostly men" },
  { value: "other", label: "Other" },
];

export const TARGET_LOCATIONS = [
  "Nationwide",
  "Hà Nội",
  "TP. Hồ Chí Minh",
  "Đà Nẵng",
  "Hải Phòng",
  "Cần Thơ",
  "Northern Vietnam",
  "Central Vietnam",
  "Southern Vietnam",
  "Overseas",
] as const;

export const TARGET_INTERESTS = NICHES;

export const INCOME_LEVELS = ["Low", "Middle", "Upper-middle", "High"] as const;

export const PARTNER_TYPES: readonly Option[] = [
  { value: "kol", label: "KOL / KOC" },
  { value: "agency", label: "Agency" },
  { value: "brand", label: "Brand team members" },
];

export const CREATOR_TIERS: readonly Option[] = [
  { value: "nano", label: "Nano · under 10K" },
  { value: "micro", label: "Micro · 10K–100K" },
  { value: "mid", label: "Mid · 100K–500K" },
  { value: "macro", label: "Macro · 500K–1M" },
  { value: "mega", label: "Mega · over 1M" },
];

export const CREATOR_NICHES = NICHES;
export const CREATOR_LANGUAGES = LANGUAGES;

export const USAGE_RIGHTS: readonly Option[] = [
  { value: "none", label: "No reuse" },
  { value: "organic", label: "Repost on brand channels" },
  { value: "paid", label: "Use in paid ads (whitelisting)" },
];

export const CAMPAIGN_PLATFORMS = [
  "TikTok",
  "Instagram",
  "Facebook",
  "YouTube",
  "Threads",
  "Shopee Live",
  "TikTok Shop Live",
  "Other",
] as const;

export const DELIVERABLE_FORMATS = [
  "Short video",
  "Long video",
  "Photo post",
  "Story",
  "Livestream",
  "Review",
  "Unboxing",
] as const;

export const TONES = [
  "Playful",
  "Honest",
  "Expert",
  "Premium",
  "Inspiring",
  "Funny",
] as const;

export const BUDGET_VISIBILITY: readonly Option[] = [
  { value: "range", label: "Show a range" },
  { value: "exact", label: "Show the exact total" },
  { value: "hidden", label: "Hide it" },
];

export const COMPENSATION_MODELS: readonly Option[] = [
  { value: "fixed", label: "Fixed fee" },
  { value: "per_deliverable", label: "Per deliverable" },
  { value: "commission", label: "Commission per order" },
  { value: "product_only", label: "Product only (gifting)" },
  { value: "hybrid", label: "Fee + commission" },
];

export const BUDGET_LINES = [
  "Creator fees",
  "Product samples",
  "Agency fee",
  "Paid ads",
  "Other",
] as const;

export const MILESTONE_OWNERS = ["Brand", "Agency", "Creator"] as const;

export const CAMPAIGN_VISIBILITY: readonly Option[] = [
  { value: "public", label: "Public · shown in search" },
  { value: "brand_only", label: "Brand only · hidden from search" },
];

export const FILE_ACCESS: readonly Option[] = [
  { value: "public", label: "Anyone who can see the campaign" },
  { value: "members", label: "Campaign members only" },
];

export function labelOf(options: readonly Option[], value: string): string {
  return options.find((option) => option.value === value)?.label ?? value;
}

/* ------------------------------------------------------------------ */
/* Field shapes                                                        */
/* ------------------------------------------------------------------ */

export type CampaignMedia = { kind: "image" | "video"; url: string; caption: string };

export type ProductLink = { platform: string; url: string };

export type CampaignProduct = {
  id: string;
  name: string;
  category: string;
  description: string;
  sellingPoints: string[];
  price: number | null;
  links: ProductLink[];
  media: CampaignMedia[];
  sampleProvided: boolean;
  sampleReturn: string;
  sampleQuantity: number | null;
};

export type CampaignKpi = {
  id: string;
  metric: string;
  target: number | null;
  unit: string;
  primary: boolean;
};

export type Deliverable = {
  id: string;
  platform: string;
  format: string;
  quantity: number | null;
  notes: string;
};

export type BudgetLine = { id: string; label: string; amount: number | null };

export type PaymentStage = { id: string; label: string; percent: number | null; due: string };

export type Milestone = {
  id: string;
  name: string;
  date: string;
  owner: string;
  notes: string;
};

export type CampaignFile = {
  id: string;
  name: string;
  url: string;
  size: number;
  type: string;
  access: "public" | "members";
};

export type CampaignFields = {
  overview: {
    name: string;
    headline: string;
    coverUrl: string;
    objective: string;
    secondaryObjectives: string[];
    industries: string[];
    collaborationTypes: string[];
    description: string;
    tags: string[];
  };
  products: { items: CampaignProduct[] };
  goals: {
    kpis: CampaignKpi[];
    measurement: string[];
    successDefinition: string;
  };
  audience: {
    ageMin: number;
    ageMax: number;
    gender: string;
    locations: string[];
    interests: string[];
    incomeLevels: string[];
    persona: string;
    painPoints: string;
  };
  requirements: {
    partnerTypes: string[];
    tiers: string[];
    minFollowers: number | null;
    minEngagementRate: number | null;
    niches: string[];
    creatorCount: number | null;
    locations: string[];
    languages: string[];
    exclusivityDays: number | null;
    competitors: string[];
    usageRights: string;
    usageMonths: number | null;
  };
  content: {
    platforms: string[];
    deliverables: Deliverable[];
    keyMessage: string;
    brief: string;
    tones: string[];
    dos: string[];
    donts: string[];
    hashtags: string[];
    mentions: string[];
    references: string[];
    draftReview: boolean;
    maxRevisions: number | null;
    adDisclosure: boolean;
  };
  budget: {
    total: number | null;
    visibility: string;
    compensationModel: string;
    feeMin: number | null;
    feeMax: number | null;
    commissionRate: number | null;
    allocation: BudgetLine[];
    paymentTerms: string;
    paymentStages: PaymentStage[];
  };
  timeline: {
    applicationDeadline: string;
    startDate: string;
    endDate: string;
    estimated: boolean;
    milestones: Milestone[];
  };
  resources: {
    files: CampaignFile[];
    contactUserId: string;
    contactEmail: string;
    contactPhone: string;
    contactZalo: string;
    visibility: "public" | "brand_only";
    acceptingApplications: boolean;
    applicationQuestions: string[];
    internalNotes: string;
  };
};

export const SECTION_KEYS = [
  "overview",
  "products",
  "goals",
  "audience",
  "requirements",
  "content",
  "budget",
  "timeline",
  "resources",
] as const;

export type SectionKey = (typeof SECTION_KEYS)[number];

export const SECTION_META: Record<SectionKey, { title: string; short: string; description: string }> = {
  overview: {
    title: "Overview",
    short: "Overview",
    description: "Name the campaign, say what it should achieve and who it is for.",
  },
  products: {
    title: "Products",
    short: "Products",
    description: "Show creators exactly what they will promote.",
  },
  goals: {
    title: "Goals & KPIs",
    short: "KPIs",
    description: "The numbers that decide whether the campaign worked.",
  },
  audience: {
    title: "Target audience",
    short: "Audience",
    description: "The customers the content should reach.",
  },
  requirements: {
    title: "Partner requirements",
    short: "Partners",
    description: "The creators and agencies you want on board.",
  },
  content: {
    title: "Content & format",
    short: "Content",
    description: "Where to post, what to deliver and how it should feel.",
  },
  budget: {
    title: "Budget & pay",
    short: "Budget",
    description: "How much you spend and how partners get paid.",
  },
  timeline: {
    title: "Timeline",
    short: "Timeline",
    description: "Key dates. Mark them as estimates if they may move.",
  },
  resources: {
    title: "Files, contact & visibility",
    short: "Files",
    description: "Briefs and guidelines, who to contact, and who can see the campaign.",
  },
};

export const LIMITS = {
  name: 120,
  headline: 160,
  description: 3000,
  shortText: 160,
  longText: 2000,
  tag: 40,
  url: 400,
  products: 10,
  media: 8,
  kpis: 10,
  deliverables: 12,
  milestones: 15,
  files: 12,
  questions: 3,
  list: 20,
  money: 1_000_000_000_000,
} as const;

let idCounter = 0;

/** Short id for list rows. Unique enough inside one campaign. */
export function rowId(prefix = "r"): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}${idCounter.toString(36)}${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function createEmptyProduct(): CampaignProduct {
  return {
    id: rowId("p"),
    name: "",
    category: "",
    description: "",
    sellingPoints: [],
    price: null,
    links: [],
    media: [],
    sampleProvided: false,
    sampleReturn: "keep",
    sampleQuantity: null,
  };
}

export function createEmptyCampaign(contactUserId = ""): CampaignFields {
  return {
    overview: {
      name: "",
      headline: "",
      coverUrl: "",
      objective: "",
      secondaryObjectives: [],
      industries: [],
      collaborationTypes: [],
      description: "",
      tags: [],
    },
    products: { items: [createEmptyProduct()] },
    goals: {
      kpis: [{ id: rowId("k"), metric: "", target: null, unit: "", primary: true }],
      measurement: [],
      successDefinition: "",
    },
    audience: {
      ageMin: 18,
      ageMax: 34,
      gender: "all",
      locations: [],
      interests: [],
      incomeLevels: [],
      persona: "",
      painPoints: "",
    },
    requirements: {
      partnerTypes: [],
      tiers: [],
      minFollowers: null,
      minEngagementRate: null,
      niches: [],
      creatorCount: null,
      locations: [],
      languages: [],
      exclusivityDays: null,
      competitors: [],
      usageRights: "none",
      usageMonths: null,
    },
    content: {
      platforms: [],
      deliverables: [{ id: rowId("d"), platform: "", format: "", quantity: 1, notes: "" }],
      keyMessage: "",
      brief: "",
      tones: [],
      dos: [],
      donts: [],
      hashtags: [],
      mentions: [],
      references: [],
      draftReview: true,
      maxRevisions: 2,
      adDisclosure: true,
    },
    budget: {
      total: null,
      visibility: "range",
      compensationModel: "",
      feeMin: null,
      feeMax: null,
      commissionRate: null,
      allocation: [],
      paymentTerms: "",
      paymentStages: [],
    },
    timeline: {
      applicationDeadline: "",
      startDate: "",
      endDate: "",
      estimated: true,
      milestones: [],
    },
    resources: {
      files: [],
      contactUserId,
      contactEmail: "",
      contactPhone: "",
      contactZalo: "",
      visibility: "public",
      acceptingApplications: true,
      applicationQuestions: [],
      internalNotes: "",
    },
  };
}

/* ------------------------------------------------------------------ */
/* Section rules. The form ticks a section when it has no issue; the   */
/* server refuses to publish while any section has one.                */
/* ------------------------------------------------------------------ */

export type SectionIssues = Record<SectionKey, Record<string, string>>;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isDate(value: string): boolean {
  return DATE_PATTERN.test(value) && !Number.isNaN(Date.parse(value));
}

export function sectionIssues(fields: CampaignFields): SectionIssues {
  const issues: SectionIssues = {
    overview: {},
    products: {},
    goals: {},
    audience: {},
    requirements: {},
    content: {},
    budget: {},
    timeline: {},
    resources: {},
  };

  const o = fields.overview;
  if (o.name.trim().length < 4) issues.overview.name = "Use at least 4 characters.";
  if (!o.headline.trim()) issues.overview.headline = "Add a one-line headline.";
  if (!o.objective) issues.overview.objective = "Pick the main objective.";
  if (!o.industries.length) issues.overview.industries = "Pick at least one industry.";
  if (!o.collaborationTypes.length) issues.overview.collaborationTypes = "Pick how you want to work together.";
  if (!o.description.trim()) issues.overview.description = "Describe the campaign.";

  const products = fields.products.items;
  if (!products.length) {
    issues.products.items = "Add at least one product.";
  }
  products.forEach((product, index) => {
    if (!product.name.trim()) issues.products[`${index}.name`] = "Name the product.";
    if (!product.category) issues.products[`${index}.category`] = "Pick a category.";
    if (!product.description.trim()) issues.products[`${index}.description`] = "Describe the product.";
  });

  const kpis = fields.goals.kpis;
  if (!kpis.length) issues.goals.kpis = "Add at least one KPI.";
  kpis.forEach((kpi, index) => {
    if (!kpi.metric.trim()) issues.goals[`${index}.metric`] = "Pick a metric.";
    if (!kpi.target || kpi.target <= 0) issues.goals[`${index}.target`] = "Set a target above 0.";
  });

  const a = fields.audience;
  if (a.ageMin < 13 || a.ageMax > 65 || a.ageMin > a.ageMax) {
    issues.audience.age = "Pick an age range between 13 and 65+.";
  }
  if (!a.locations.length) issues.audience.locations = "Pick at least one area.";

  if (!fields.requirements.partnerTypes.length) {
    issues.requirements.partnerTypes = "Pick who can join.";
  }

  const c = fields.content;
  if (!c.platforms.length) issues.content.platforms = "Pick at least one platform.";
  if (!c.deliverables.length) issues.content.deliverables = "Add at least one deliverable.";
  c.deliverables.forEach((item, index) => {
    if (!item.platform) issues.content[`${index}.platform`] = "Pick a platform.";
    if (!item.format) issues.content[`${index}.format`] = "Pick a format.";
    if (!item.quantity || item.quantity < 1) issues.content[`${index}.quantity`] = "At least 1.";
  });
  if (!c.keyMessage.trim()) issues.content.keyMessage = "Write the key message.";

  const b = fields.budget;
  if (!b.total || b.total <= 0) issues.budget.total = "Enter the total budget.";
  if (!b.visibility) issues.budget.visibility = "Choose what partners see.";
  if (!b.compensationModel) issues.budget.compensationModel = "Choose how partners are paid.";
  if (
    (b.compensationModel === "commission" || b.compensationModel === "hybrid") &&
    (!b.commissionRate || b.commissionRate <= 0)
  ) {
    issues.budget.commissionRate = "Enter the commission rate.";
  }
  if (b.feeMin !== null && b.feeMax !== null && b.feeMin > b.feeMax) {
    issues.budget.feeMax = "The maximum must be above the minimum.";
  }

  const tl = fields.timeline;
  if (!isDate(tl.startDate)) issues.timeline.startDate = "Pick a start date.";
  if (!isDate(tl.endDate)) issues.timeline.endDate = "Pick an end date.";
  else if (isDate(tl.startDate) && tl.endDate < tl.startDate) {
    issues.timeline.endDate = "The end date must be after the start date.";
  }
  if (tl.applicationDeadline && isDate(tl.endDate) && tl.applicationDeadline > tl.endDate) {
    issues.timeline.applicationDeadline = "Close applications before the campaign ends.";
  }

  const r = fields.resources;
  if (!r.contactUserId) issues.resources.contactUserId = "Pick a contact person.";
  if (!r.visibility) issues.resources.visibility = "Choose who can see the campaign.";

  return issues;
}

export function countIssues(issues: SectionIssues): number {
  return SECTION_KEYS.reduce((sum, key) => sum + Object.keys(issues[key]).length, 0);
}

/* ------------------------------------------------------------------ */
/* API shapes                                                          */
/* ------------------------------------------------------------------ */

export type CampaignRole = "lead" | "collaborator";

export const CAMPAIGN_ROLE_META: Record<CampaignRole, { label: string; hint: string }> = {
  lead: {
    label: "Campaign Lead",
    hint: "Edits the campaign, invites and approves people, changes roles.",
  },
  collaborator: {
    label: "Collaborator",
    hint: "Works on the campaign and sees its internal details.",
  },
};

export type MemberOrigin = "brand" | "kol" | "agency";

export const ORIGIN_LABEL: Record<MemberOrigin, string> = {
  brand: "Brand team",
  kol: "KOL / KOC",
  agency: "Agency",
};

export type ApplicationStatus = "pending" | "approved" | "rejected" | "withdrawn" | "expired";

export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, string> = {
  pending: "Waiting for review",
  approved: "Approved",
  rejected: "Declined",
  withdrawn: "Withdrawn",
  expired: "No longer open",
};

export type PersonRef = {
  id: string;
  username: string;
  avatarUrl: string;
  role: string;
};

export type CompanyRef = { id: string; name: string; logoUrl: string };

export type CampaignMemberView = {
  user: PersonRef;
  email: string;
  role: CampaignRole;
  origin: MemberOrigin;
  company: CompanyRef | null;
  joinedAt: string;
  isCreator: boolean;
};

/* ------------------------------------------------------------------ */
/* Application form                                                    */
/* ------------------------------------------------------------------ */

export const APPLY_LIMITS = {
  messageMin: 30,
  message: 1000,
  idea: 800,
  answer: 600,
  links: 3,
  link: 300,
  fee: 100_000_000_000,
};

export type ApplicationInput = {
  agencyId: string;
  message: string;
  proposedFee: number | null;
  feeNegotiable: boolean;
  availableFrom: string;
  contentIdea: string;
  links: string[];
  answers: string[];
  agreed: boolean;
};

const LINK_PATTERN = /^https?:\/\/[^\s]+\.[^\s]+$/i;

/** Field errors for an application; empty when it can be sent. */
export function applicationIssues(
  input: ApplicationInput,
  questions: string[],
  options: { needsFee: boolean; endDate: string },
): Record<string, string> {
  const issues: Record<string, string> = {};
  const message = input.message.trim();
  if (message.length < APPLY_LIMITS.messageMin) issues.message = `Write at least ${APPLY_LIMITS.messageMin} characters about why you fit.`;
  else if (message.length > APPLY_LIMITS.message) issues.message = `Keep it under ${APPLY_LIMITS.message} characters.`;
  if (options.needsFee && input.proposedFee !== null) {
    if (!Number.isFinite(input.proposedFee) || input.proposedFee < 0) issues.proposedFee = "Enter a fee of 0 or more.";
    else if (input.proposedFee > APPLY_LIMITS.fee) issues.proposedFee = "That fee looks too high.";
  }
  if (options.needsFee && input.proposedFee === null && !input.feeNegotiable) {
    issues.proposedFee = "Enter your fee or tick “Open to discuss”.";
  }
  if (input.availableFrom) {
    if (!isDate(input.availableFrom)) issues.availableFrom = "Pick a valid date.";
    else if (isDate(options.endDate) && input.availableFrom > options.endDate) issues.availableFrom = "This is after the campaign ends.";
  }
  if (input.contentIdea.trim().length > APPLY_LIMITS.idea) issues.contentIdea = `Keep it under ${APPLY_LIMITS.idea} characters.`;
  if (input.links.length > APPLY_LIMITS.links) issues.links = `Add up to ${APPLY_LIMITS.links} links.`;
  input.links.forEach((link, index) => {
    if (link.trim() && !LINK_PATTERN.test(link.trim())) issues[`link.${index}`] = "Enter a full link starting with https://";
  });
  questions.forEach((_, index) => {
    const answer = (input.answers[index] ?? "").trim();
    if (!answer) issues[`answer.${index}`] = "Answer this question.";
    else if (answer.length > APPLY_LIMITS.answer) issues[`answer.${index}`] = `Keep it under ${APPLY_LIMITS.answer} characters.`;
  });
  if (!input.agreed) issues.agreed = "Confirm you read the brief.";
  return issues;
}

export type CampaignApplicationView = {
  id: string;
  applicant: PersonRef & { headline: string };
  origin: MemberOrigin;
  company: CompanyRef | null;
  message: string;
  proposedFee: number | null;
  feeNegotiable: boolean;
  availableFrom: string;
  contentIdea: string;
  links: string[];
  answers: { question: string; answer: string }[];
  status: ApplicationStatus;
  reason: string;
  createdAt: string;
  decidedAt: string;
};

export type ActivityEntry = {
  at: string;
  actor: string;
  text: string;
};

/** What the signed-in member can do on one campaign. */
export type CampaignViewer = {
  role: CampaignRole | null;
  isCreator: boolean;
  /** Member of the brand that owns the campaign. */
  sameBrand: boolean;
  canEdit: boolean;
  application: { id: string; status: ApplicationStatus; reason: string } | null;
  canApply: boolean;
  applyBlockedReason: string;
  /** Agencies the member can apply for. Empty for everyone else. */
  applyAgencies: CompanyRef[];
  /** A waiting invitation from a Campaign Lead. */
  invite: CampaignInviteView | null;
};

export type InviteStatus = "pending" | "accepted" | "declined" | "cancelled" | "expired";

export const INVITE_STATUS_LABEL: Record<InviteStatus, string> = {
  pending: "Waiting for an answer",
  accepted: "Accepted",
  declined: "Declined",
  cancelled: "Cancelled",
  expired: "No longer open",
};

export const INVITE_LIMITS = { message: 800 };

export type CampaignInviteView = {
  id: string;
  campaign: {
    id: string;
    name: string;
    brand: CompanyRef;
    coverUrl: string;
    headline: string;
    objective: string;
    platforms: string[];
    products: string[];
    startDate: string;
    endDate: string;
    /** Follows the brand's budget visibility. */
    budgetText: string;
  };
  invitee: PersonRef;
  invitedBy: PersonRef;
  origin: MemberOrigin;
  company: CompanyRef | null;
  message: string;
  offeredFee: number | null;
  status: InviteStatus;
  createdAt: string;
  respondedAt: string;
};

/** A campaign the signed-in lead could invite someone to. */
export type BookableCampaign = {
  id: string;
  name: string;
  brand: CompanyRef;
  status: CampaignStatus;
  canInvite: boolean;
  reason: string;
};

export type CampaignView = {
  id: string;
  brand: CompanyRef;
  status: CampaignStatus;
  createdBy: PersonRef;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
  fields: CampaignFields;
  /** Budget words that follow the brand's visibility choice. */
  budgetText: string;
  /** False when private parts were removed for this viewer. */
  full: boolean;
  memberCount: number;
  leads: PersonRef[];
  pendingCount: number;
  lockedAgency: CompanyRef | null;
  contact: (PersonRef & { email: string }) | null;
  views: number;
  viewer: CampaignViewer;
};

export type CampaignSummaryCard = {
  id: string;
  name: string;
  headline: string;
  coverUrl: string;
  brand: CompanyRef;
  status: CampaignStatus;
  objective: string;
  industries: string[];
  platforms: string[];
  startDate: string;
  endDate: string;
  estimated: boolean;
  applicationDeadline: string;
  budgetLabel: string;
  memberCount: number;
  pendingCount: number;
  myRole: CampaignRole | null;
  updatedAt: string;
  completion: number;
};

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

export function formatVnd(value: number | null | undefined): string {
  if (!value) {
    return "—";
  }

  return `${new Intl.NumberFormat("vi-VN").format(value)} ₫`;
}

export function compactVnd(value: number): string {
  if (value >= 1_000_000_000) return `${trim(value / 1_000_000_000)}B ₫`;
  if (value >= 1_000_000) return `${trim(value / 1_000_000)}M ₫`;
  if (value >= 1_000) return `${trim(value / 1_000)}K ₫`;
  return `${value} ₫`;
}

function trim(value: number): string {
  return value.toFixed(value >= 10 ? 0 : 1).replace(/\.0$/, "");
}

/** Budget words a partner sees, following the brand's visibility choice. */
export function budgetLabel(total: number | null, visibility: string): string {
  if (!total) return "Budget not set";
  if (visibility === "hidden") return "Budget on request";
  if (visibility === "exact") return compactVnd(total);

  const steps = [10e6, 50e6, 100e6, 300e6, 500e6, 1e9, 5e9];
  const upper = steps.find((step) => total <= step);
  const lowerIndex = upper ? steps.indexOf(upper) - 1 : steps.length - 1;
  const lower = lowerIndex >= 0 ? steps[lowerIndex] : 0;

  if (!upper) return `Over ${compactVnd(steps[steps.length - 1])}`;
  return lower ? `${compactVnd(lower)}–${compactVnd(upper)}` : `Under ${compactVnd(upper)}`;
}

export function formatDate(value: string): string {
  if (!value) return "—";
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Whole days from today to a yyyy-mm-dd date. Negative when it has passed. */
export function daysUntil(value: string): number | null {
  if (!isDate(value)) return null;
  const today = new Date();
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((Date.parse(value) - start) / 86_400_000);
}

/** Share of sections with every required field filled, 0–100. */
export function completionOf(fields: CampaignFields): number {
  const issues = sectionIssues(fields);
  const done = SECTION_KEYS.filter((key) => !Object.keys(issues[key]).length).length;
  return Math.round((done / SECTION_KEYS.length) * 100);
}
