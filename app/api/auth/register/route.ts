import { hash } from "bcryptjs";
import { jsonError } from "@/lib/api-response";
import {
  createUser,
  DuplicateUserError,
  findUserByEmail,
  findUserByUsername,
} from "@/lib/db/users";
import { confirmSignup, dropSignup, startSignup } from "@/lib/db/signups";
import { ACCEPT_ERROR, LEGAL_VERSION } from "@/lib/legal";
import { mailerConfigured, sendMail, signupCodeEmail } from "@/lib/mailer";
import { addressOf, logSecurity, take } from "@/lib/security";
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
  acceptTerms?: unknown;
};

/** Step 1: checks the details and emails a code. No account exists yet. */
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

  if (payload.acceptTerms !== true) {
    return jsonError(ACCEPT_ERROR, 422);
  }

  if (!mailerConfigured()) {
    console.error("[register] SMTP is not set up, so sign-up with email is closed.");
    return jsonError("Sign-up with email is not available right now. Please continue with Google.", 503);
  }

  const address = addressOf(request);

  if (!(await take("register", address))) {
    await logSecurity("register blocked", email, address);
    return jsonError("Too many new accounts from this network. Please try again in an hour.", 429);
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

  const allowed = await Promise.all([take("signupCodePair", `${email} ${address}`), take("signupCodeEmail", email)]);

  if (allowed.includes(false)) {
    await logSecurity("register blocked", email, address);
    return jsonError("We sent several codes to this email already. Please try again in an hour.", 429);
  }

  const passwordHash = await hash(password, BCRYPT_ROUNDS);
  const signup = await startSignup({ username, email, passwordHash, termsVersion: LEGAL_VERSION });

  if (!(await sendMail({ to: email, ...signupCodeEmail(signup.code) }))) {
    await dropSignup(signup.id);
    return jsonError("We couldn't send the code to this email. Please check the address or continue with Google.", 502);
  }

  return Response.json({ signupId: signup.id }, { status: 202 });
}

/** Step 2: { signupId, code }. The right code creates the account. */
export async function PUT(request: Request) {
  let payload: { signupId?: unknown; code?: unknown };

  try {
    payload = await request.json();
  } catch {
    return jsonError("Invalid request body.", 400);
  }

  const id = typeof payload.signupId === "string" ? payload.signupId : "";
  const code = typeof payload.code === "string" ? payload.code.replace(/\s/g, "") : "";

  if (!id || !/^\d{6}$/.test(code)) {
    return jsonError("Type the 6 numbers from the email.", 422);
  }

  const address = addressOf(request);

  if (!(await take("signupConfirm", address))) {
    return jsonError("Too many tries. Please wait an hour and try again.", 429);
  }

  const signup = await confirmSignup(id, code);

  if (signup === "wrong") {
    return jsonError("That code is not right. Please check the email again.", 422);
  }

  if (signup === "expired") {
    return jsonError("This code no longer works. Please ask for a new one.", 410);
  }

  try {
    const user = await createUser({ ...signup, provider: "credentials" });
    await dropSignup(id);
    await logSecurity("register", signup.email, address);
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
