import { auth } from "@/lib/auth";
import {
  findUserByEmail,
  findUserById,
  sessionVersionOf,
  type PublicUser,
} from "@/lib/db/users";

/** The signed-in member, read fresh from the users collection. */
export async function getCurrentUser(): Promise<PublicUser | null> {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase() ?? "";

  if (!session?.user || !email) {
    return null;
  }

  const { id, sessionVersion } = session.user;

  /* Signed in with Google, and the account was created a moment ago. */
  if (!id) {
    return findUserByEmail(email);
  }

  const [user, version] = await Promise.all([findUserById(id), sessionVersionOf(id)]);

  /* The id must belong to the address that signed in, and the session must not have been ended. */
  return user && user.email === email && version === (sessionVersion ?? 0) ? user : null;
}
