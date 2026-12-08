export const USER_ROLES = ["kol", "brand", "agency"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_META: Record<
  UserRole,
  { label: string; singular: string; description: string }
> = {
  kol: {
    label: "KOL / KOC",
    singular: "creator",
    description:
      "Creators making the content — your reach, niches and past campaigns.",
  },
  brand: {
    label: "Brand",
    singular: "brand",
    description: "Sellers booking creators and agencies to run campaigns.",
  },
  agency: {
    label: "Agency",
    singular: "agency",
    description: "Booking agencies managing campaigns for brands and creators.",
  },
};

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 24;
export const PASSWORD_MIN_LENGTH = 8;

const USERNAME_PATTERN = /^[A-Za-z0-9._]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function validateUsername(value: string): string | null {
  const username = value.trim();

  if (!username) {
    return "Please choose a username.";
  }

  if (
    username.length < USERNAME_MIN_LENGTH ||
    username.length > USERNAME_MAX_LENGTH
  ) {
    return `Username must be between ${USERNAME_MIN_LENGTH} and ${USERNAME_MAX_LENGTH} characters.`;
  }

  if (!USERNAME_PATTERN.test(username)) {
    return "Use letters, numbers, dots and underscores only.";
  }

  return null;
}

export function validateEmail(value: string): string | null {
  const email = normalizeEmail(value);

  if (!email) {
    return "Please enter your email address.";
  }

  if (!EMAIL_PATTERN.test(email)) {
    return "Please enter a valid email address.";
  }

  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) {
    return "Please choose a password.";
  }

  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }

  return null;
}

export function validateAvatarUrl(value: string): string | null {
  const url = value.trim();

  if (!url) {
    return null;
  }

  if (url.length > 500) {
    return "That image link is a little too long.";
  }

  if (!/^https?:\/\/\S+$/i.test(url)) {
    return "Use a full image link starting with http(s)://.";
  }

  return null;
}

export function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" && (USER_ROLES as readonly string[]).includes(value)
  );
}
