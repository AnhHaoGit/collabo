"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { RoleArt } from "@/components/auth/role-art";
import {
  ArrowRightIcon,
  ChartIcon,
  CheckIcon,
  ClockIcon,
  PlayIcon,
  ScaleIcon,
  SearchIcon,
  ShieldIcon,
  SparklesIcon,
} from "@/components/icons";
import { CampaignBoardArt, RevenueArt } from "@/components/landing/landing-art";
import { usePreferences } from "@/components/preferences";
import type { UserRole } from "@/lib/validation";

const CONTAINER = "mx-auto w-full max-w-[1180px] px-5 sm:px-8";

const PROBLEM_ROLES: { key: "brand" | "agency" | "creator"; role: UserRole }[] = [
  { key: "brand", role: "brand" },
  { key: "agency", role: "agency" },
  { key: "creator", role: "kol" },
];

const FEATURE_ICONS = [
  SearchIcon,
  ScaleIcon,
  ClockIcon,
  PlayIcon,
  ChartIcon,
  ShieldIcon,
];

function SectionHead({
  eyebrow,
  title,
  lead,
  center = false,
}: {
  eyebrow: string;
  title: string;
  lead: string;
  center?: boolean;
}) {
  return (
    <div
      data-reveal
      className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}
    >
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-3 text-[1.8rem] font-light leading-[1.1] tracking-[-0.035em] text-ink sm:text-[2.4rem]">
        {title}
      </h2>
      <p className="mt-4 text-[14px] leading-relaxed text-ink-soft sm:text-[14.5px]">
        {lead}
      </p>
    </div>
  );
}

function Section({
  id,
  children,
  className,
}: {
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`relative py-16 sm:py-24 ${className ?? ""}`}>
      <div className={CONTAINER}>{children}</div>
    </section>
  );
}

export function LandingSections() {
  const { t } = usePreferences();

  return (
    <>
      {/* ---------------- Problem ---------------- */}
      <Section id="why" className="border-y border-line/70 bg-cream/60">
        <SectionHead
          eyebrow={t.problem.eyebrow}
          title={t.problem.title}
          lead={t.problem.lead}
        />

        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {PROBLEM_ROLES.map((item, index) => {
            const card = t.problem[item.key];

            return (
              <article
                key={item.key}
                data-reveal
                style={{ transitionDelay: `${index * 90}ms` }}
                className="card overflow-hidden"
              >
                <div className="art-frame aspect-[16/10] border-b border-line/80 bg-cream">
                  <RoleArt role={item.role} />
                </div>
                <div className="p-6">
                  <span className="tag">{card.role}</span>
                  <h3 className="mt-3 text-[15px] font-medium leading-snug tracking-[-0.01em] text-ink">
                    {card.title}
                  </h3>
                  <ul className="mt-4 space-y-2.5">
                    {card.points.map((point) => (
                      <li
                        key={point}
                        className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink-soft"
                      >
                        <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-sand" />
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      </Section>

      {/* ---------------- Solution ---------------- */}
      <Section id="solution">
        <SectionHead
          eyebrow={t.solution.eyebrow}
          title={t.solution.title}
          lead={t.solution.lead}
        />

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {t.solution.features.map((feature, index) => {
            const Icon = FEATURE_ICONS[index] ?? SparklesIcon;

            return (
              <article
                key={feature.title}
                data-reveal
                style={{ transitionDelay: `${(index % 3) * 70}ms` }}
                className="card-soft group p-6 transition duration-300 hover:-translate-y-1 hover:border-moss/70 hover:bg-white/80"
              >
                <div className="flex items-start justify-between">
                  <span className="icon-chip transition-colors duration-300 group-hover:bg-sage group-hover:text-cream">
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="text-[10.5px] tracking-[0.18em] text-ink-faint">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 className="mt-5 text-[14.5px] font-medium tracking-[-0.01em] text-ink">
                  {feature.title}
                </h3>
                <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
                  {feature.copy}
                </p>
              </article>
            );
          })}
        </div>

        <div className="mt-12 grid gap-5 lg:grid-cols-[1.25fr_1fr]">
          <div
            data-reveal
            className="overflow-hidden rounded-panel border border-line bg-white/70 p-3 shadow-soft"
          >
            <div className="flex items-center justify-between px-3 pb-3 pt-1">
              <p className="text-[11px] uppercase tracking-[0.18em] text-ink-faint">
                {t.solution.boardLabel}
              </p>
              <span className="flex items-center gap-1.5 text-[11px] text-sage">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sage" />
                live
              </span>
            </div>
            <CampaignBoardArt className="h-auto w-full" />
          </div>

          <div
            data-reveal
            className="flex flex-col justify-between gap-5 rounded-panel border border-line bg-white/70 p-3 shadow-soft"
          >
            <RevenueArt className="h-auto w-full" />
            <div className="rounded-[22px] bg-cream px-5 py-4">
              <p className="flex items-center gap-2 text-[12px] font-medium text-sage-dark">
                <CheckIcon className="h-3.5 w-3.5" />
                {t.solution.features[5]?.title}
              </p>
              <p className="mt-2 text-[11.5px] leading-relaxed text-ink-soft">
                {t.solution.features[5]?.copy}
              </p>
            </div>
          </div>
        </div>
      </Section>

      {/* ---------------- How it works ---------------- */}
      <Section id="how" className="border-y border-line/70 bg-cream/60">
        <SectionHead
          eyebrow={t.how.eyebrow}
          title={t.how.title}
          lead={t.how.lead}
        />

        <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {t.how.steps.map((step, index) => (
            <li
              key={step.title}
              data-reveal
              style={{ transitionDelay: `${index * 80}ms` }}
              className="relative rounded-[26px] border border-line bg-white px-5 pb-6 pt-5"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-sage text-[12.5px] font-medium text-cream">
                  {index + 1}
                </span>
                <span className="h-px flex-1 bg-line" />
              </div>
              <h3 className="mt-4 text-[13.5px] font-medium text-ink">
                {step.title}
              </h3>
              <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
                {step.copy}
              </p>
            </li>
          ))}
        </ol>
      </Section>

      {/* ---------------- Milestones ---------------- */}
      <Section id="milestones">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <SectionHead
            eyebrow={t.milestones.eyebrow}
            title={t.milestones.title}
            lead={t.milestones.lead}
          />

          <ol className="relative space-y-7 border-l border-line pl-7">
            {t.milestones.items.map((item, index) => (
              <li
                key={item.period}
                data-reveal
                style={{ transitionDelay: `${index * 70}ms` }}
                className="relative"
              >
                <span className="absolute -left-[35px] top-1 grid h-4 w-4 place-items-center rounded-full border border-moss bg-ivory">
                  <span className="h-1.5 w-1.5 rounded-full bg-sage" />
                </span>
                <p className="text-[10.5px] uppercase tracking-[0.2em] text-ink-faint">
                  {item.period}
                </p>
                <h3 className="mt-1.5 text-[14px] font-medium text-ink">
                  {item.title}
                </h3>
                <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-ink-soft">
                  {item.copy}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      {/* ---------------- Achievements ---------------- */}
      <Section className="pt-0 sm:pt-0">
        <div
          data-reveal
          className="rounded-panel border border-line bg-mist/45 px-6 py-10 sm:px-10 sm:py-12"
        >
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="eyebrow">{t.achievements.eyebrow}</p>
              <h2 className="mt-3 max-w-lg text-[1.6rem] font-light leading-[1.15] tracking-[-0.03em] text-ink sm:text-[2rem]">
                {t.achievements.title}
              </h2>
              <p className="mt-3 max-w-md text-[13px] leading-relaxed text-ink-soft">
                {t.achievements.lead}
              </p>
            </div>
            <span className="tag bg-white/70">{t.footer.made}</span>
          </div>

          <dl className="mt-9 grid gap-5 sm:grid-cols-3">
            {t.achievements.items.map((item) => (
              <div
                key={item.label}
                className="rounded-[22px] border border-line/80 bg-white/75 px-5 py-5"
              >
                <dt className="sr-only">{item.label}</dt>
                <dd>
                  <span className="block text-[1.7rem] font-light tracking-[-0.03em] text-sage-dark">
                    {item.value}
                  </span>
                  <span className="mt-2 block text-[11.5px] leading-relaxed text-ink-soft">
                    {item.label}
                  </span>
                </dd>
              </div>
            ))}
          </dl>

          <ul className="mt-5 grid gap-3 sm:grid-cols-3">
            {t.achievements.awards.map((award) => (
              <li
                key={award.title}
                className="rounded-[22px] border border-line/70 bg-cream/80 px-5 py-4"
              >
                <p className="flex items-center gap-2 text-[12px] font-medium text-ink">
                  <SparklesIcon className="h-3.5 w-3.5 text-sage" />
                  {award.title}
                </p>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-soft">
                  {award.copy}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      {/* ---------------- Pricing ---------------- */}
      <Section id="pricing" className="border-y border-line/70 bg-cream/60">
        <SectionHead
          eyebrow={t.pricing.eyebrow}
          title={t.pricing.title}
          lead={t.pricing.lead}
          center
        />

        <div className="mx-auto mt-12 grid max-w-4xl items-stretch gap-5 md:grid-cols-2">
          {t.pricing.plans.map((plan, index) => {
            const featured = index === 1;

            return (
              <article
                key={plan.name}
                data-reveal
                style={{ transitionDelay: `${index * 80}ms` }}
                className={
                  featured
                    ? "panel-deep relative flex flex-col rounded-panel px-7 py-8 shadow-soft"
                    : "card flex flex-col px-7 py-8"
                }
              >
                {featured ? (
                  <span className="absolute right-6 top-6 rounded-full bg-cream/15 px-3 py-1 text-[10px] uppercase tracking-[0.14em] text-cream/80">
                    {t.pricing.popular}
                  </span>
                ) : null}

                <p
                  className={
                    featured
                      ? "text-[10.5px] uppercase tracking-[0.2em] text-cream/60"
                      : "eyebrow"
                  }
                >
                  {plan.name}
                </p>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span
                    className={
                      featured
                        ? "text-[2rem] font-light tracking-[-0.035em] text-cream"
                        : "text-[2rem] font-light tracking-[-0.035em] text-ink"
                    }
                  >
                    {plan.price}
                  </span>
                  <span
                    className={
                      featured
                        ? "text-[11.5px] text-cream/60"
                        : "text-[11.5px] text-ink-faint"
                    }
                  >
                    {t.pricing.perMonth}
                  </span>
                </div>

                <p
                  className={
                    featured
                      ? "mt-3 text-[12.5px] leading-relaxed text-cream/70"
                      : "mt-3 text-[12.5px] leading-relaxed text-ink-soft"
                  }
                >
                  {plan.copy}
                </p>

                <ul className="mt-6 flex-1 space-y-2.5">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className={
                        featured
                          ? "flex gap-2.5 text-[12.5px] leading-relaxed text-cream/80"
                          : "flex gap-2.5 text-[12.5px] leading-relaxed text-ink-soft"
                      }
                    >
                      <CheckIcon
                        className={
                          featured
                            ? "mt-0.5 h-3.5 w-3.5 shrink-0 text-moss"
                            : "mt-0.5 h-3.5 w-3.5 shrink-0 text-sage"
                        }
                      />
                      {feature}
                    </li>
                  ))}
                </ul>

                <Link
                  href="/app/register"
                  className={
                    featured
                      ? "btn btn-cream btn-block mt-7"
                      : "btn btn-secondary btn-block mt-7"
                  }
                >
                  {plan.cta}
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </Link>
              </article>
            );
          })}
        </div>

        <p className="mt-6 text-center text-[11.5px] text-ink-faint">
          {t.pricing.note}
        </p>
      </Section>

      {/* ---------------- FAQ ---------------- */}
      <Section id="faq">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <SectionHead
            eyebrow={t.faq.eyebrow}
            title={t.faq.title}
            lead={t.faq.lead}
          />

          <div className="space-y-3">
            {t.faq.items.map((item, index) => (
              <details
                key={item.q}
                data-reveal
                style={{ transitionDelay: `${index * 50}ms` }}
                className="faq-item group rounded-[22px] border border-line bg-white/70"
                open={index === 0}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 px-5 py-4 text-[13px] font-medium text-ink sm:px-6">
                  {item.q}
                  <span className="faq-sign relative h-3.5 w-3.5 shrink-0 text-sage">
                    <span className="absolute left-0 top-1/2 h-[1.6px] w-full -translate-y-1/2 rounded-full bg-current" />
                    <span className="absolute left-1/2 top-0 h-full w-[1.6px] -translate-x-1/2 rounded-full bg-current transition-transform duration-200 group-open:scale-y-0" />
                  </span>
                </summary>
                <p className="px-5 pb-5 text-[12.5px] leading-relaxed text-ink-soft sm:px-6">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </Section>
    </>
  );
}
