import type { CompanyKind } from "@/lib/profile";

export type { CompanyKind };

export type CompanyMemberRole = "admin" | "member";

export type CompanyView = {
  id: string;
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
  createdAt: string;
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
