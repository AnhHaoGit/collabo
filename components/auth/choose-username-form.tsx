"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { AcceptTerms } from "@/components/auth/accept-terms";
import { Avatar } from "@/components/avatar";
import { ArrowRightIcon } from "@/components/icons";
import { ACCEPT_ERROR } from "@/lib/legal";
import {
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  validateUsername,
} from "@/lib/validation";

export function ChooseUsernameForm() {
  const { data: session, status, update } = useSession();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [termsError, setTermsError] = useState<string>();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/app/login");
    } else if (status === "authenticated" && !session?.user?.needsUsername) {
      router.replace("/app");
    }
  }, [status, session, router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const nextUsernameError = validateUsername(username);
    setUsernameError(nextUsernameError);

    setTermsError(accepted ? undefined : ACCEPT_ERROR);

    if (nextUsernameError || !accepted) {
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/username", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), acceptTerms: accepted }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setFormError(data.error ?? "We couldn't save your username.");
        setSubmitting(false);
        return;
      }

      await update().catch(() => null);
      router.replace("/app/choose-role");
      router.refresh();
    } catch {
      setFormError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-7">
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-white/70 px-3.5 py-2.5">
        <Avatar
          src={session?.user?.image}
          name={session?.user?.name ?? "Collabo"}
          size="sm"
        />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-ink">
            {session?.user?.name ?? "New account"}
          </p>
          <p className="truncate text-[11.5px] text-ink-faint">
            {session?.user?.email ?? "Connecting to Google…"}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
        {formError ? (
          <p role="alert" className="alert alert-error">
            {formError}
          </p>
        ) : null}

        <div>
          <label htmlFor="choose-username" className="field-label">
            Username
          </label>
          <input
            id="choose-username"
            name="username"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(event) => {
              setUsername(event.target.value);
              setUsernameError(null);
            }}
            placeholder="olivia.bennett"
            className="field"
            aria-invalid={Boolean(usernameError)}
            aria-describedby="choose-username-hint"
          />
          {usernameError ? (
            <p className="field-error">{usernameError}</p>
          ) : (
            <p id="choose-username-hint" className="field-hint">
              {USERNAME_MIN_LENGTH}–{USERNAME_MAX_LENGTH} characters. Letters,
              numbers, dots and underscores.
            </p>
          )}
        </div>

        <AcceptTerms
          checked={accepted}
          error={termsError}
          onChange={(next) => {
            setAccepted(next);
            setTermsError(undefined);
          }}
        />

        <button
          type="submit"
          className="btn btn-primary btn-block"
          disabled={submitting || status !== "authenticated"}
        >
          {submitting ? "Saving…" : "Continue"}
          {submitting ? null : <ArrowRightIcon className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
}
