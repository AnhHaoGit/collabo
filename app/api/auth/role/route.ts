import { unstable_update } from "@/lib/auth";
import { jsonError } from "@/lib/api-response";
import { updateUserRole } from "@/lib/db/users";
import { getCurrentUser } from "@/lib/session";
import { isUserRole } from "@/lib/validation";

type RolePayload = {
  role?: unknown;
};

export async function POST(request: Request) {
  const existingUser = await getCurrentUser();

  if (!existingUser) {
    return jsonError("You need to sign in first.", 401);
  }

  let payload: RolePayload;

  try {
    payload = await request.json();
  } catch {
    return jsonError("Invalid request body.", 400);
  }

  if (!isUserRole(payload.role)) {
    return jsonError("Choose how you are joining Collabo.", 422);
  }

  /* Companies, campaigns and payments depend on the role, so it is chosen once. */
  if (existingUser.role && existingUser.role !== payload.role) {
    return jsonError("Your role is already set and can't be changed.", 409);
  }

  const user = await updateUserRole(existingUser.email, payload.role);

  if (!user) {
    return jsonError("We couldn't save your role. Please try again.", 500);
  }

  await unstable_update({});

  return Response.json({ user });
}
