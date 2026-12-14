import { randomBytes, randomInt } from "node:crypto";
import type { Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { mark } from "@/lib/security";

/* A sign-up waits here until the person types the code sent to their address.
   Each try has its own id, known only to the browser that started it, so a code
   can never confirm a password that someone else chose. */

const MINUTES = 15;
const MAX_TRIES = 5;

type SignupDocument = {
  _id: string;
  username: string;
  email: string;
  passwordHash: string;
  termsVersion: string;
  code: string;
  tries: number;
  expiresAt: Date;
};
export type Signup = Pick<SignupDocument, "username" | "email" | "passwordHash" | "termsVersion">;

let indexReady: Promise<unknown> | undefined;

async function signups(): Promise<Collection<SignupDocument>> {
  const collection = (await getDatabase()).collection<SignupDocument>("pending_signups");
  indexReady ??= collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch((error) => {
    indexReady = undefined;
    throw error;
  });
  await indexReady;
  return collection;
}

const codeMark = (id: string, code: string) => mark(`signup ${id} ${code}`);

export async function startSignup(input: Signup): Promise<{ id: string; code: string }> {
  const id = randomBytes(24).toString("base64url");
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  await (await signups()).insertOne({ _id: id, ...input, code: codeMark(id, code), tries: 0, expiresAt: new Date(Date.now() + MINUTES * 60_000) });
  return { id, code };
}

export async function dropSignup(id: string): Promise<void> {
  await (await signups()).deleteOne({ _id: id });
}

/** The waiting sign-up when the code is right, "wrong" otherwise, "expired" after too long or too many tries. */
export async function confirmSignup(id: string, code: string): Promise<Signup | "wrong" | "expired"> {
  const collection = await signups();
  const found = await collection.findOneAndUpdate(
    { _id: id, tries: { $lt: MAX_TRIES }, expiresAt: { $gt: new Date() } },
    { $inc: { tries: 1 } },
    { returnDocument: "after" },
  );
  if (!found) return "expired";
  if (found.code !== codeMark(id, code)) return found.tries >= MAX_TRIES ? "expired" : "wrong";
  const { username, email, passwordHash, termsVersion } = found;
  return { username, email, passwordHash, termsVersion };
}
