import type { DefaultSession } from "next-auth";
import type { UserRole } from "@/lib/validation";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username?: string;
      role?: UserRole;
      avatarUrl?: string;
      sessionVersion?: number;
      needsUsername?: boolean;
      needsRole?: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    sessionVersion?: number;
    username?: string;
    role?: UserRole;
    avatarUrl?: string;
    needsUsername?: boolean;
    needsRole?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    sessionVersion?: number;
    userId?: string;
    username?: string;
    role?: UserRole;
    avatarUrl?: string;
    needsUsername?: boolean;
    needsRole?: boolean;
  }
}
