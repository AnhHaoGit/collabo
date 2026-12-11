/* Shapes shared by the brand join-request API and UI. */

export type JoinStatus = "pending" | "approved" | "rejected" | "withdrawn" | "expired";

export const JOIN_STATUS_LABEL: Record<JoinStatus, string> = {
  pending: "Waiting for an admin",
  approved: "Approved",
  rejected: "Declined",
  withdrawn: "Withdrawn",
  expired: "Closed",
};

export const JOIN_LIMITS = {
  position: 80,
  messageMin: 20,
  message: 1000,
  link: 300,
  reason: 400,
};

export type JoinRequestInput = {
  position: string;
  department: string;
  message: string;
  workEmail: string;
  linkedinUrl: string;
};

export type JoinRequestView = {
  id: string;
  companyId: string;
  applicant: { id: string; username: string; avatarUrl: string; role: string; headline: string };
  position: string;
  department: string;
  message: string;
  workEmail: string;
  linkedinUrl: string;
  status: JoinStatus;
  reason: string;
  createdAt: string;
  decidedAt: string;
  decidedBy: string;
};

/** What the signed-in member can do about joining one company. */
export type JoinState = {
  canRequest: boolean;
  blockedReason: string;
  request: { id: string; status: JoinStatus; reason: string; createdAt: string } | null;
};

export const DEPARTMENTS = [
  "Marketing",
  "Brand",
  "Communications / PR",
  "Sales",
  "E-commerce",
  "Product",
  "Design / Creative",
  "Partnerships",
  "Leadership",
  "Other",
] as const;

const URL_PATTERN = /^https?:\/\/[^\s]+\.[^\s]+$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Field errors for a join request; empty when it can be sent. */
export function joinRequestIssues(input: JoinRequestInput): Partial<Record<keyof JoinRequestInput, string>> {
  const issues: Partial<Record<keyof JoinRequestInput, string>> = {};
  const position = input.position.trim();
  const message = input.message.trim();
  if (position.length < 2) issues.position = "Enter your job title.";
  else if (position.length > JOIN_LIMITS.position) issues.position = `Keep it under ${JOIN_LIMITS.position} characters.`;
  if (!input.department) issues.department = "Pick your team.";
  if (message.length < JOIN_LIMITS.messageMin) issues.message = `Write at least ${JOIN_LIMITS.messageMin} characters so the admin knows who you are.`;
  else if (message.length > JOIN_LIMITS.message) issues.message = `Keep it under ${JOIN_LIMITS.message} characters.`;
  if (input.workEmail.trim() && !EMAIL_PATTERN.test(input.workEmail.trim())) issues.workEmail = "Enter a valid email.";
  if (input.linkedinUrl.trim() && !URL_PATTERN.test(input.linkedinUrl.trim())) issues.linkedinUrl = "Enter a full link starting with https://";
  return issues;
}
