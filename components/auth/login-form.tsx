"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { ArrowRightIcon, GoogleIcon } from "@/components/icons";
import { usePreferences } from "@/components/preferences";

const OAUTH_ERRORS: Record<string, string> = {
  Configuration:
    "Google sign-in is not configured yet. Add AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET to .env.local.",
  AccessDenied: "Google sign-in was cancelled.",
  OAuthSignin: "Google sign-in could not be started. Please try again.",
  OAuthCallback: "Google sign-in could not be completed. Please try again.",
  OAuthAccountNotLinked:
    "This email is already registered with a password. Sign in with your email instead.",
  CredentialsSignin: "Email or password is incorrect.",
};

export function LoginForm() {
  const router = useRouter();
  const { t } = usePreferences();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    const code = searchParams.get("error");
    if (code) {
      setError(OAUTH_ERRORS[code] ?? "We couldn't sign you in. Please try again.");
    }
  }, [searchParams]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const result = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });

      if (!result || result.error) {
        const message = result?.code === "too_many" ? "Too many tries. Please wait 15 minutes and try again." : t.toast.loginFailed;
        setError(message);
        toast.error(message);
        setSubmitting(false);
        return;
      }

      toast.success(t.toast.loginSuccess);
      router.replace("/app?welcome=login");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      toast.error("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-8">
      <button
        type="button"
        className="btn btn-google btn-block"
        onClick={() => {
          setError(null);
          setGoogleLoading(true);
          void signIn("google", { redirectTo: "/app" });
        }}
        disabled={googleLoading || submitting}
      >
        <GoogleIcon className="h-[18px] w-[18px]" />
        {googleLoading ? "Connecting to Google…" : "Continue with Google"}
      </button>

      <div className="divider my-6">or sign in with email</div>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error ? (
          <p role="alert" className="alert alert-error">
            {error}
          </p>
        ) : null}

        <div>
          <label htmlFor="email" className="field-label">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@studio.com"
            className="field"
          />
        </div>

        <div>
          <label htmlFor="password" className="field-label">
            Password
          </label>
          <div className="field-wrap">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Your password"
              className="field"
            />
            <button
              type="button"
              className="field-affix"
              onClick={() => setShowPassword((current) => !current)}
              aria-pressed={showPassword}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <button
          type="submit"
          className="btn btn-primary btn-block"
          disabled={submitting}
        >
          {submitting ? "Signing in…" : "Sign in"}
          {submitting ? null : <ArrowRightIcon className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
}
