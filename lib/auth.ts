import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { compare } from "bcryptjs";
import {
  findUserByEmail,
  findUserCredentialsByEmail,
  touchLastLogin,
} from "@/lib/db/users";
import { isUserRole, normalizeEmail } from "@/lib/validation";

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  pages: { signIn: "/app/login" },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
    Credentials({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = normalizeEmail(String(credentials?.email ?? ""));
        const password = String(credentials?.password ?? "");

        if (!email || !password) {
          return null;
        }

        const user = await findUserCredentialsByEmail(email);

        if (!user?.passwordHash || !user._id) {
          return null;
        }

        const passwordMatches = await compare(password, user.passwordHash);

        if (!passwordMatches) {
          return null;
        }

        return {
          id: user._id.toString(),
          email: user.email,
          name: user.username,
          username: user.username,
          role: user.role,
          avatarUrl: user.avatarUrl ?? "",
          needsUsername: false,
          needsRole: !user.role,
        };
      },
    }),
  ],
  events: {
    async signIn({ user, account }) {
      const email = normalizeEmail(user.email ?? "");
      const existing = email ? await findUserByEmail(email) : null;
      const id = existing?.id ?? (account?.provider === "credentials" ? user.id : "");

      if (id) {
        await touchLastLogin(id).catch(() => null);
      }
    },
  },
  callbacks: {
    async jwt({ token, user, account, trigger, session }) {
      if (trigger === "update" && session?.user) {
        const updates = session.user;

        if (typeof updates.id === "string" && updates.id) {
          token.userId = updates.id;
          token.needsUsername = false;
        }

        if (typeof updates.username === "string" && updates.username) {
          token.username = updates.username;
          token.name = updates.username;
        }

        if (isUserRole(updates.role)) {
          token.role = updates.role;
          token.needsRole = false;
        }

        if (typeof updates.avatarUrl === "string") {
          token.avatarUrl = updates.avatarUrl;
        }

        return token;
      }

      if (user) {
        if (account?.provider === "google") {
          const existingUser = await findUserByEmail(
            normalizeEmail(user.email ?? ""),
          );

          if (existingUser) {
            token.userId = existingUser.id;
            token.username = existingUser.username;
            token.role = existingUser.role;
            token.avatarUrl = existingUser.avatarUrl;
            token.needsUsername = false;
            token.needsRole = !existingUser.role;
          } else {
            token.userId = "";
            token.username = user.name ?? "";
            token.avatarUrl = user.image ?? "";
            token.needsUsername = true;
            token.needsRole = true;
          }

          return token;
        }

        token.userId = user.id ?? "";
        token.username = user.username ?? user.name ?? "";
        token.role = isUserRole(user.role) ? user.role : undefined;
        token.avatarUrl = user.avatarUrl ?? "";
        token.needsUsername = !user.id;
        token.needsRole = !isUserRole(user.role);
      }

      return token;
    },
    session({ session, token }) {
      session.user.id =
        typeof token.userId === "string" ? token.userId : "";
      session.user.username =
        typeof token.username === "string" ? token.username : undefined;
      session.user.role = isUserRole(token.role) ? token.role : undefined;
      session.user.avatarUrl =
        typeof token.avatarUrl === "string" ? token.avatarUrl : undefined;
      session.user.needsUsername = Boolean(token.needsUsername);
      session.user.needsRole = Boolean(token.needsRole);

      return session;
    },
  },
});
