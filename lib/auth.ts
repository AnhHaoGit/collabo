import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { compare, hash } from "bcryptjs";
import {
  findUserByEmail,
  findUserCredentialsByEmail,
  touchLastLogin,
} from "@/lib/db/users";
import { addressOf, logSecurity, release, take } from "@/lib/security";
import { isUserRole, normalizeEmail } from "@/lib/validation";

class TooManyTries extends CredentialsSignin {
  code = "too_many";
}

/* Compared when there is no such account, so the answer takes as long as for a real one. */
let decoy: Promise<string> | undefined;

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
      async authorize(credentials, request) {
        const email = normalizeEmail(String(credentials?.email ?? ""));
        const password = String(credentials?.password ?? "");

        if (!email || !password) {
          return null;
        }

        const address = addressOf(request);
        const pair = `${email} ${address}`;
        const allowed = await Promise.all([take("signInPair", pair), take("signInEmail", email), take("signInAddress", address)]);

        if (allowed.includes(false)) {
          await logSecurity("sign-in blocked", email, address);
          throw new TooManyTries();
        }

        const user = await findUserCredentialsByEmail(email);
        const passwordMatches = await compare(password, user?.passwordHash ?? (await (decoy ??= hash("no such account", 12))));

        if (!user?.passwordHash || !user._id || !passwordMatches) {
          await logSecurity("sign-in failed", email, address);
          return null;
        }

        await release("signInPair", pair);
        await logSecurity("sign-in", email, address);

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
