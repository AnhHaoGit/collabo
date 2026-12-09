import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthSplit } from "@/components/auth/auth-split";
import { LoginForm } from "@/components/auth/login-form";
import { Brand } from "@/components/brand";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Collabo workspace.",
};

export default function LoginPage() {
  return (
    <AuthSplit caption="Every campaign, contract and conversation, kept in one calm workspace.">
      <div className="lg:hidden">
        <Brand />
      </div>

      <header className="mt-8 lg:mt-0">
        <p className="eyebrow">Welcome back</p>
        <h1 className="mt-3 text-[2rem] font-light leading-[1.12] tracking-[-0.03em] text-ink sm:text-[2.35rem]">
          Sign in to Collabo
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">
          Pick up your campaigns, chats and contracts right where you left them.
        </p>
      </header>

      <Suspense fallback={<div className="mt-8 h-[320px]" />}>
        <LoginForm />
      </Suspense>

      <p className="mt-8 text-[13.5px] text-ink-soft">
        New to Collabo?{" "}
        <Link href="/app/register" className="link">
          Create an account
        </Link>
      </p>

      <Link
        href="/"
        className="mt-10 inline-block text-[12px] uppercase tracking-[0.18em] text-ink-faint transition-colors hover:text-sage"
      >
        ← Back to home
      </Link>
    </AuthSplit>
  );
}
