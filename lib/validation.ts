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
/** bcrypt ignores everything after 72 bytes, so a longer password would be a false promise. */
const PASSWORD_MAX_BYTES = 72;

/* The passwords attackers try first. */
const COMMON_PASSWORDS = new Set(
  "password password1 password12 password123 password1234 passw0rd p@ssw0rd p@ssword 12345678 123456789 1234567890 12345678910 123123123 11223344 1122334455 87654321 987654321 0987654321 123456789a a123456789 a1234567 a12345678 abc12345 abcd1234 abc123456 qwerty123 qwerty12 qwertyui qwertyuiop qwerty123456 1q2w3e4r 1q2w3e4r5t 1qaz2wsx q1w2e3r4 zaq12wsx asdfghjkl asdf1234 iloveyou iloveyou1 iloveyou2 sunshine princess football baseball superman starwars welcome1 welcome123 admin123 admin1234 administrator letmein1 trustno1 whatever michelle jennifer computer internet dragon123 monkey123 charlie1 samsung1 changeme changeme123 secret123 test1234 testtest matkhau1 matkhau123 matkhau123456 anhyeuem anhyeuem123 emyeuanh vietnam1 vietnam123 collabo1 collabo123".split(" "),
);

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

  if (new TextEncoder().encode(value).length > PASSWORD_MAX_BYTES) {
    return "That password is too long. Use 72 characters at most.";
  }

  if (COMMON_PASSWORDS.has(value.toLowerCase()) || /^(.)\1+$/.test(value)) {
    return "That password is too easy to guess. Please choose another one.";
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
