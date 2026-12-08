import type { Metadata } from "next";
import { AuthSplit } from "@/components/auth/auth-split";
import { ChooseUsernameForm } from "@/components/auth/choose-username-form";
import { Brand } from "@/components/brand";

export const metadata: Metadata = {
  title: "Choose your username",
  description: "Finish setting up your Collabo account.",
};

export default function ChooseUsernamePage() {
  return (
    <AuthSplit caption="One more step before your first collaboration begins.">
      <div className="lg:hidden">
        <Brand />
      </div>

      <header className="mt-8 lg:mt-0">
        <p className="eyebrow">Almost there</p>
        <h1 className="mt-3 text-[2rem] font-light leading-[1.12] tracking-[-0.03em] text-ink sm:text-[2.35rem]">
          Choose your username
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">
          Google signed you in. Pick the name brands, agencies and creators will
          see across Collabo.
        </p>
      </header>

      <ChooseUsernameForm />
    </AuthSplit>
  );
}
