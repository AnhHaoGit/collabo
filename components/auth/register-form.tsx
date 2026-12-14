"use client";

import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { toast } from "react-toastify";
import { AcceptTerms } from "@/components/auth/accept-terms";
import { ArrowRightIcon, GoogleIcon } from "@/components/icons";
import { usePreferences } from "@/components/preferences";
import { ACCEPT_ERROR } from "@/lib/legal";
import {
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  validateEmail,
  validatePassword,
  validateUsername,
} from "@/lib/validation";

type FormState = {
  username: string;
  email: string;
  password: string;
};

type FieldErrors = Partial<Record<keyof FormState | "terms", string>>;

export function RegisterForm() {
  const router = useRouter();
  const { t } = usePreferences();
  const [form, setForm] = useState<FormState>({
    username: "",
    email: "",
    password: "",
  });
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function validate() {
    const nextErrors: FieldErrors = {};

    const usernameError = validateUsername(form.username);
    if (usernameError) nextErrors.username = usernameError;

    const emailError = validateEmail(form.email);
    if (emailError) nextErrors.email = emailError;

    const passwordError = validatePassword(form.password);
    if (passwordError) nextErrors.password = passwordError;

    if (!accepted) nextErrors.terms = ACCEPT_ERROR;

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!validate()) {
      toast.warning(t.toast.checkForm);
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: form.username.trim(),
          email: form.email.trim().toLowerCase(),
          password: form.password,
          acceptTerms: accepted,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setFormError(data.error ?? t.toast.registerFailed);
        toast.error(data.error ?? t.toast.registerFailed);
        setSubmitting(false);
        return;
      }

      const result = await signIn("credentials", {
        email: form.email.trim().toLowerCase(),
        password: form.password,
        redirect: false,
      });

      if (!result || result.error) {
        toast.info(t.toast.registerSuccess);
        router.replace("/app/login");
        return;
      }

      toast.success(t.toast.registerSuccess);
      router.replace("/app/choose-role");
      router.refresh();
    } catch {
      setFormError("Something went wrong. Please try again.");
      toast.error("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-7">
      <button
        type="button"
        className="btn btn-google btn-block"
        onClick={() => {
          setFormError(null);
          setGoogleLoading(true);
          void signIn("google", { redirectTo: "/app" });
        }}
        disabled={googleLoading || submitting}
      >
        <GoogleIcon className="h-[18px] w-[18px]" />
        {googleLoading ? "Connecting to Google…" : "Continue with Google"}
      </button>

      <div className="divider my-6">or sign up with email</div>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {formError ? (
          <p role="alert" className="alert alert-error">
            {formError}
          </p>
        ) : null}

        <div>
          <label htmlFor="username" className="field-label">
            Username
          </label>
          <input
            id="username"
            name="username"
            type="text"
            autoComplete="username"
            value={form.username}
            onChange={(event) => update("username", event.target.value)}
            placeholder="olivia.bennett"
            className="field"
            aria-invalid={Boolean(errors.username)}
            aria-describedby="username-hint"
          />
          {errors.username ? (
            <p className="field-error">{errors.username}</p>
          ) : (
            <p id="username-hint" className="field-hint">
              {USERNAME_MIN_LENGTH}–{USERNAME_MAX_LENGTH} characters. Letters,
              numbers, dots and underscores.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="register-email" className="field-label">
            Email
          </label>
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
            placeholder="you@studio.com"
            className="field"
            aria-invalid={Boolean(errors.email)}
          />
          {errors.email ? <p className="field-error">{errors.email}</p> : null}
        </div>

        <div>
          <label htmlFor="register-password" className="field-label">
            Password
          </label>
          <div className="field-wrap">
            <input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={form.password}
              onChange={(event) => update("password", event.target.value)}
              placeholder="At least 8 characters"
              className="field"
              aria-invalid={Boolean(errors.password)}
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
          {errors.password ? (
            <p className="field-error">{errors.password}</p>
          ) : null}
        </div>

        <AcceptTerms
          checked={accepted}
          error={errors.terms}
          onChange={(next) => {
            setAccepted(next);
            setErrors((current) => ({ ...current, terms: undefined }));
          }}
        />

        <button
          type="submit"
          className="btn btn-primary btn-block"
          disabled={submitting}
        >
          {submitting ? "Creating your account…" : "Create account"}
          {submitting ? null : <ArrowRightIcon className="h-4 w-4" />}
        </button>

        <p className="text-center text-[12px] leading-relaxed text-ink-faint">
          Next you&apos;ll pick whether you join as a creator, a brand or an
          agency.
        </p>
      </form>
    </div>
  );
}
