import type { DefaultSession } from "next-auth";
import type { UserRole } from "@/lib/validation";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username?: string;
      role?: UserRole;
      avatarUrl?: string;
      needsUsername?: boolean;
      needsRole?: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    username?: string;
    role?: UserRole;
    avatarUrl?: string;
    needsUsername?: boolean;
    needsRole?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId?: string;
    username?: string;
    role?: UserRole;
    avatarUrl?: string;
    needsUsername?: boolean;
    needsRole?: boolean;
  }
}
