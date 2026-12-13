import type { CompanyKind, SocialLink } from "@/lib/profile";

export type { CompanyKind };

export type CompanyMemberRole = "admin" | "member";

export type CompanyView = {
  id: string;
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
  industries: string[];
  storeLinks: { platform: string; url: string }[];
  targetAudience: string;
  productMedia: { kind: "image" | "video"; url: string; caption: string }[];
  services: string[];
  pricingModels: string[];
  createdAt: string;
  updatedAt: string;
  memberCount: number;
  myRole: CompanyMemberRole | null;
};

export type CompanyMemberView = {
  userId: string;
  username: string;
  email: string;
  avatarUrl: string;
  role: CompanyMemberRole;
  joinedAt: string;
};

export type CompanyDetail = {
  /** There is an email or phone, but it is not open to this viewer yet. */
  contactHidden?: boolean;
  company: CompanyView;
  members: CompanyMemberView[];
};

export type CompanyInviteStatus = "pending" | "accepted" | "declined" | "cancelled" | "expired";

export const COMPANY_INVITE_MESSAGE_MAX = 500;

/** An invitation to join a team, with enough about the company to decide. */
export type CompanyInviteView = {
  id: string;
  company: Pick<
    CompanyView,
    "id" | "name" | "kind" | "logoUrl" | "tagline" | "description" | "industries" | "services" | "website" | "address" | "foundedYear" | "memberCount"
  >;
  invitee: { id: string; username: string; avatarUrl: string };
  invitedBy: { id: string; username: string; avatarUrl: string };
  message: string;
  status: CompanyInviteStatus;
  createdAt: string;
  respondedAt: string;
};
