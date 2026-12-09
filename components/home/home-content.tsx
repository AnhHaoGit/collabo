"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import {
  ArrowRightIcon,
  CampaignsIcon,
  ChatIcon,
  CheckIcon,
  SearchIcon,
} from "@/components/icons";
import { ROLE_META } from "@/lib/validation";

const QUICK_ACTIONS = [
  {
    href: "/search",
    title: "Find KOLs & agencies",
    description:
      "Search creators by reach, niche and past campaigns, then save the ones you like.",
    icon: SearchIcon,
  },
  {
    href: "/profile",
    title: "Create a campaign",
    description:
      "Brief your goal, product, KPI and budget, then invite the partners you need.",
    icon: CampaignsIcon,
  },
  {
    href: "/chats",
    title: "Start a conversation",
    description:
      "Discuss, agree and sign in one thread — with files, samples and receipts.",
    icon: ChatIcon,
  },
] as const;

const STEPS = ["Account created", "Complete your profile", "Save your first creator", "Launch your first campaign"] as const;

export function HomeContent() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const [profileComplete, setProfileComplete] = useState(false);
  useEffect(() => { fetch("/api/profile").then(r=>r.json()).then(d=>setProfileComplete(Boolean(d.user?.profileComplete))).catch(()=>{}); }, []);
  const stepStates = STEPS.map((label,index)=>({label,done:index===0||(index===1&&profileComplete)}));

  const welcome = searchParams.get("welcome");
  const isNewAccount = welcome === "signup";
  const isReturning = welcome === "login";

  const username = session?.user?.username || "there";
  const role = session?.user?.role;
  const roleMeta = role ? ROLE_META[role] : null;

  const heading = isNewAccount
    ? `Welcome to Collabo, ${username}`
    : isReturning
      ? `Welcome back, ${username}`
      : `Hello, ${username}`;

  const subheading = isNewAccount
    ? `Your ${roleMeta?.singular ?? "Collabo"} account is ready. Here is how to get your first collaboration moving.`
    : isReturning
      ? "Your campaigns, chats and contracts are waiting exactly where you left them."
      : "Here is where your collaborations stand today.";

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10 sm:px-8 lg:px-12 lg:py-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow">Your collaboration desk</p>
        <span className="tag">
          {roleMeta ? roleMeta.label : "Collabo member"}
        </span>
      </div>

      <section className="relative mt-5 overflow-hidden rounded-panel bg-sage-dark px-7 py-10 text-cream shadow-soft sm:px-10 sm:py-12 lg:px-12">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full border border-cream/15" />
          <div className="absolute -right-4 -top-10 h-40 w-40 rounded-full border border-cream/10" />
          <div className="absolute -bottom-28 left-1/4 h-64 w-64 rounded-full bg-moss/15 blur-3xl" />
        </div>

        <div className="relative">
          <p className="eyebrow eyebrow-light">
            {isNewAccount
              ? "Account ready"
              : isReturning
                ? "Signed in"
                : "Welcome"}
          </p>
          <h1 className="mt-4 max-w-2xl text-[2rem] font-light leading-[1.1] tracking-[-0.03em] sm:text-[2.55rem]">
            {heading}
            <span className="text-moss">.</span>
          </h1>
          <p className="mt-4 max-w-xl text-[14.5px] leading-relaxed text-cream/70">
            {subheading}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/search" className="btn btn-cream">
              Explore creators
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link href="/profile" className="btn btn-outline-light">
              Create a campaign
            </Link>
            <Link href="/profile" className="btn btn-outline-light">
              Edit profile
            </Link>
            {role === "agency" || role === "brand" ? <Link href="/companies" className="btn btn-outline-light">View your {role === "agency" ? "Agency" : "Brand"}</Link> : null}
          </div>
        </div>
      </section>

      <section className="mt-10">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-[15px] font-medium tracking-[-0.01em] text-ink">
            Your next moves
          </h2>
          <p className="hidden text-[12px] text-ink-faint sm:block">
            Everything you need to run a campaign end to end
          </p>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;

            return (
              <Link
                key={action.href}
                href={action.href}
                className="card group p-6 transition duration-200 hover:-translate-y-0.5 hover:shadow-lift"
              >
                <span className="icon-chip">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <h3 className="mt-5 text-[14.5px] font-medium text-ink">
                  {action.title}
                </h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
                  {action.description}
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-sage">
                  Open
                  <ArrowRightIcon className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <section className="card p-6 sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[14.5px] font-medium text-ink">
              Getting started
            </h2>
            <span className="text-[12px] text-ink-faint">{stepStates.filter(s=>s.done).length} of 4 complete</span>
          </div>

          <div className="progress mt-4">
            <div className="progress-fill" style={{ width: `${(stepStates.filter((step) => step.done).length / STEPS.length) * 100}%` }} />
          </div>

          <ul className="mt-5 space-y-3">
            {stepStates.map((step, index) => (
              <li key={step.label} className="flex items-center gap-3">
                <span className="step-dot" data-done={step.done}>
                  {step.done ? (
                    <CheckIcon className="h-3 w-3" />
                  ) : (
                    index + 1
                  )}
                </span>
                <span
                  className={
                    step.done
                      ? "text-[13px] text-ink-faint line-through"
                      : "text-[13px] text-ink-soft"
                  }
                >
                  {step.label}
                </span>
              </li>
            ))}
          </ul>

          <Link
            href={role === "agency" ? "/agency" : "/profile"}
            className="mt-6 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-sage transition-colors hover:text-sage-dark"
          >
            Continue setup
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        </section>

        <section className="card-soft flex flex-col justify-between p-6 sm:p-7">
          <div>
            <h2 className="text-[14.5px] font-medium text-ink">
              Recent activity
            </h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
              Nothing here yet. New campaigns, chat threads and signed contracts
              will appear in this feed.
            </p>
          </div>

          <div className="mt-8 rounded-2xl border border-dashed border-sand/70 px-4 py-7 text-center">
            <span className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-white text-sage-dark">
              <ChatIcon className="h-[18px] w-[18px]" />
            </span>
            <p className="mt-3 text-[12px] text-ink-faint">
              Your workspace is quiet — for now.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
