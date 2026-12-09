import { auth } from "@/lib/auth";
import {
  findUserByEmail,
  findUserById,
  type PublicUser,
} from "@/lib/db/users";

/** The signed-in member, read fresh from the users collection. */
export async function getCurrentUser(): Promise<PublicUser | null> {
  const session = await auth();
  const id = session?.user?.id;

  if (id) {
    const user = await findUserById(id);
    if (user) {
      return user;
    }
  }

  const email = session?.user?.email ?? "";

  if (!email) {
    return null;
  }

  return findUserByEmail(email);
}
