import { auth, unstable_update } from "@/lib/auth";
import { jsonError } from "@/lib/api-response";
import { createUser, DuplicateUserError, findUserByEmail } from "@/lib/db/users";
import { validateAvatarUrl, validateUsername } from "@/lib/validation";

type UsernamePayload = {
  username?: unknown;
};

export async function POST(request: Request) {
  const session = await auth();
  const sessionUser = session?.user;
  const email = sessionUser?.email ? sessionUser.email.toLowerCase() : "";

  if (!sessionUser || !email) {
    return jsonError("You need to sign in first.", 401);
  }

  let payload: UsernamePayload;

  try {
    payload = await request.json();
  } catch {
    return jsonError("Invalid request body.", 400);
  }

  const username =
    typeof payload.username === "string" ? payload.username.trim() : "";

  const usernameError = validateUsername(username);
  if (usernameError) {
    return jsonError(usernameError, 422);
  }

  const existingUser = await findUserByEmail(email);
  if (existingUser) {
    return jsonError("This account is already set up.", 409);
  }

  const avatarUrl = sessionUser.image ?? "";
  const avatarError = validateAvatarUrl(avatarUrl);

  try {
    const user = await createUser({
      username,
      email,
      avatarUrl: avatarError ? "" : avatarUrl,
      provider: "google",
    });

    await unstable_update({
      user: {
        id: user.id,
        username: user.username,
        avatarUrl: user.avatarUrl,
      },
    });

    return Response.json({ user }, { status: 201 });
  } catch (error) {
    if (error instanceof DuplicateUserError) {
      return jsonError(
        error.field === "username"
          ? "That username is already taken."
          : "An account with this email already exists.",
        409,
      );
    }

    console.error("[username] Could not finish account setup", error);
    return jsonError("We couldn't save your username. Please try again.", 500);
  }
}
