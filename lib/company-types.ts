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
  company: CompanyView;
  members: CompanyMemberView[];
};
