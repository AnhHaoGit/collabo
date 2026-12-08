import { hash } from "bcryptjs";
import { jsonError } from "@/lib/api-response";
import {
  createUser,
  DuplicateUserError,
  findUserByEmail,
  findUserByUsername,
} from "@/lib/db/users";
import {
  normalizeEmail,
  validateEmail,
  validatePassword,
  validateUsername,
} from "@/lib/validation";

const BCRYPT_ROUNDS = 12;

type RegisterPayload = {
  username?: unknown;
  email?: unknown;
  password?: unknown;
};

export async function POST(request: Request) {
  let payload: RegisterPayload;

  try {
    payload = await request.json();
  } catch {
    return jsonError("Invalid request body.", 400);
  }

  const username =
    typeof payload.username === "string" ? payload.username.trim() : "";
  const email =
    typeof payload.email === "string" ? normalizeEmail(payload.email) : "";
  const password = typeof payload.password === "string" ? payload.password : "";

  const usernameError = validateUsername(username);
  if (usernameError) {
    return jsonError(usernameError, 422);
  }

  const emailError = validateEmail(email);
  if (emailError) {
    return jsonError(emailError, 422);
  }

  const passwordError = validatePassword(password);
  if (passwordError) {
    return jsonError(passwordError, 422);
  }

  const [emailOwner, usernameOwner] = await Promise.all([
    findUserByEmail(email),
    findUserByUsername(username),
  ]);

  if (emailOwner) {
    return jsonError("An account with this email already exists.", 409);
  }

  if (usernameOwner) {
    return jsonError("That username is already taken.", 409);
  }

  const passwordHash = await hash(password, BCRYPT_ROUNDS);

  try {
    const user = await createUser({
      username,
      email,
      passwordHash,
      provider: "credentials",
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

    console.error("[register] Could not create user", error);
    return jsonError("We couldn't create your account. Please try again.", 500);
  }
}
