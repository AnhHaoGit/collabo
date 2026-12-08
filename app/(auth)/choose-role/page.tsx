import type { Metadata } from "next";
import { AuthSplit } from "@/components/auth/auth-split";
import { RolePicker } from "@/components/auth/role-picker";
import { Brand } from "@/components/brand";

export const metadata: Metadata = {
  title: "Choose your role",
  description:
    "Pick the side you work from on Collabo — creator, brand or agency — and your workspace opens around it.",
};

export default function ChooseRolePage() {
  return (
    <AuthSplit
      width="wide"
      caption="Every collaboration has three sides. Start from the one you work from."
    >
      <div className="lg:hidden">
        <Brand />
      </div>

      <header className="mt-8 lg:mt-0">
        <p className="eyebrow">One last step</p>
        <h1 className="mt-3 text-[2rem] font-light leading-[1.12] tracking-[-0.03em] text-ink sm:text-[2.35rem]">
          How will you use Collabo?
        </h1>
        <p className="mt-3 max-w-[34rem] text-[14px] leading-relaxed text-ink-soft">
          Your account is ready. Pick the side you work from — it shapes the
          campaigns, people and tools you see first.
        </p>
      </header>

      <RolePicker />
    </AuthSplit>
  );
}
