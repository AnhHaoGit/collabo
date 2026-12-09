import type { Metadata } from "next";
import Link from "next/link";
import { AuthSplit } from "@/components/auth/auth-split";
import { RegisterForm } from "@/components/auth/register-form";
import { Brand } from "@/components/brand";

export const metadata: Metadata = {
  title: "Create an account",
  description:
    "Join Collabo as a KOL, brand or booking agency and run collaborations in one workspace.",
};

export default function RegisterPage() {
  return (
    <AuthSplit caption="Built for the way brands, agencies and creators actually work together.">
      <div className="lg:hidden">
        <Brand />
      </div>

      <header className="mt-8 lg:mt-0">
        <p className="eyebrow">Join Collabo</p>
        <h1 className="mt-3 text-[2rem] font-light leading-[1.12] tracking-[-0.03em] text-ink sm:text-[2.35rem]">
          Create your account
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">
          One workspace for briefing, booking, negotiating and signing campaigns.
        </p>
      </header>

      <RegisterForm />

      <p className="mt-8 text-[13.5px] text-ink-soft">
        Already have an account?{" "}
        <Link href="/app/login" className="link">
          Sign in
        </Link>
      </p>
    </AuthSplit>
  );
}
