"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect } from "react";
import { AuthIllustration } from "@/components/auth/auth-illustration";
import { Brand } from "@/components/brand";
import { ArrowRightIcon, ArrowUpRightIcon, CheckIcon } from "@/components/icons";
import { LandingSections } from "@/components/landing/landing-sections";
import { usePreferences } from "@/components/preferences";
import { SettingsMenu } from "@/components/settings-menu";

export const CONTAINER = "mx-auto w-full max-w-[1180px] px-5 sm:px-8";

export function LandingPage() {
  const { t } = usePreferences();
  const { status } = useSession();

  // One observer for the whole page: sections get data-reveal, then fade in.
  useEffect(() => {
    const elements = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal]"),
    );

    if (elements.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const target = entry.target as HTMLElement;
            target.dataset.visible = "true";
            observer.unobserve(target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.06 },
    );

    for (const element of elements) {
      observer.observe(element);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div className="min-h-dvh bg-ivory">
      <noscript>
        <style>{`[data-reveal]{opacity:1 !important;transform:none !important}`}</style>
      </noscript>

      <header className="sticky top-0 z-40 border-b border-line/70 bg-ivory/85 backdrop-blur-xl">
        <div
          className={`${CONTAINER} flex h-16 items-center justify-between gap-4`}
        >
          <Brand />

          <nav className="hidden items-center gap-8 md:flex" aria-label="Landing">
            <a href="#why" className="landing-nav-link">
              {t.nav.why}
            </a>
            <a href="#how" className="landing-nav-link">
              {t.nav.how}
            </a>
            <a href="#pricing" className="landing-nav-link">
              {t.nav.pricing}
            </a>
            <a href="#faq" className="landing-nav-link">
              {t.nav.faq}
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <SettingsMenu />
            {status === "unauthenticated" ? (
              <Link href="/app/login" className="hidden text-[13px] text-ink-soft transition-colors hover:text-sage-dark sm:inline-flex">
                {t.nav.signIn}
              </Link>
            ) : null}
            <Link href="/app" className="btn btn-primary btn-sm">
              {t.nav.openApp}
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* ---------------- Hero ---------------- */}
        <section className="relative isolate overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-mist/60 blur-3xl" />
            <div className="absolute right-0 top-0 h-80 w-80 rounded-full bg-sand-soft/50 blur-3xl" />
            <div className="absolute left-1/3 top-64 h-64 w-64 rounded-full bg-moss/20 blur-3xl" />
          </div>

          <div
            className={`${CONTAINER} grid items-center gap-14 pb-16 pt-14 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12 lg:pb-24 lg:pt-20`}
          >
            <div className="rise">
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white/70 px-3.5 py-1.5 text-[11.5px] text-ink-soft backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-sage" />
                {t.hero.badge}
              </span>

              <h1 className="mt-6 text-[2.35rem] font-light leading-[1.03] tracking-[-0.045em] text-ink sm:text-[3.2rem] lg:text-[3.55rem]">
                {t.hero.titleA}
                <span className="relative inline-block whitespace-nowrap text-sage">
                  {t.hero.titleHi}
                  <svg
                    viewBox="0 0 140 12"
                    preserveAspectRatio="none"
                    className="absolute -bottom-1.5 left-0 h-2.5 w-full text-moss"
                    aria-hidden
                  >
                    <path
                      d="M3 8.4C36 4.4 78 3.4 137 5.6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                {t.hero.titleB}
              </h1>

              <p className="mt-6 max-w-[34rem] text-[14.5px] leading-relaxed text-ink-soft sm:text-[15.5px]">
                {t.hero.lead}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/app" className="btn btn-primary">
                  {t.hero.primary}
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
                <a href="#how" className="btn btn-secondary">
                  {t.hero.secondary}
                </a>
              </div>

              <p className="mt-4 flex items-center gap-2 text-[12px] text-ink-faint">
                <CheckIcon className="h-3.5 w-3.5 text-sage" />
                {t.hero.note}
              </p>

              <dl className="mt-10 grid max-w-[32rem] grid-cols-3 gap-x-4 border-t border-line pt-7">
                {t.stats.map((stat) => (
                  <div key={stat.label}>
                    <dt className="sr-only">{stat.label}</dt>
                    <dd>
                      <span className="block text-[1.35rem] font-medium tracking-[-0.03em] text-sage-dark">
                        {stat.value}
                      </span>
                      <span className="mt-1 block text-[11px] leading-snug text-ink-faint">
                        {stat.label}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="relative rise rise-delay-2">
              <div className="relative overflow-hidden rounded-[34px] border border-line/70 bg-cream shadow-soft">
                <div className="relative aspect-[4/5]">
                  <AuthIllustration className="absolute inset-0 h-full w-full" />

                  <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-5">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-medium text-sage-dark backdrop-blur">
                      <span className="h-1.5 w-1.5 rounded-full bg-sage" />
                      {t.hero.cardLabel}
                    </span>
                  </div>

                  <div className="absolute inset-x-4 bottom-4 rounded-[26px] border border-white/70 bg-cream/92 p-5 shadow-soft backdrop-blur-md sm:inset-x-5 sm:bottom-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[13.5px] font-medium text-ink">
                          {t.hero.cardTitle}
                        </p>
                        <p className="mt-1 text-[11.5px] text-ink-faint">
                          {t.hero.cardMeta}
                        </p>
                      </div>
                      <span className="rounded-full bg-sage px-2.5 py-1 text-[10.5px] font-medium text-cream">
                        {t.hero.floatThree}
                      </span>
                    </div>
                    <div className="progress mt-4">
                      <div className="progress-fill" style={{ width: "68%" }} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="animate-floaty absolute -left-2 top-[42%] hidden rounded-2xl border border-line bg-white/92 px-3.5 py-2.5 shadow-lift backdrop-blur sm:block">
                <p className="flex items-center gap-2 text-[11.5px] font-medium text-ink">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-sage text-cream">
                    <CheckIcon className="h-3 w-3" />
                  </span>
                  {t.hero.floatOne}
                </p>
              </div>

              <div className="animate-floaty-slow absolute -right-2 top-[24%] hidden rounded-2xl border border-line bg-white/92 px-3.5 py-2.5 shadow-lift backdrop-blur sm:block">
                <p className="text-[11.5px] font-medium text-ink">
                  {t.hero.floatTwo}
                </p>
                <p className="mt-0.5 text-[10.5px] text-ink-faint">
                  {t.hero.cardTitle}
                </p>
              </div>
            </div>
          </div>
        </section>

        <LandingSections />

        {/* ---------------- Final CTA ---------------- */}
        <section className={`${CONTAINER} pb-20 sm:pb-28`}>
          <div
            data-reveal
            className="panel-deep relative overflow-hidden rounded-panel px-7 py-14 shadow-soft sm:px-12 sm:py-16"
          >
            <div aria-hidden className="pointer-events-none absolute inset-0">
              <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full border border-cream/15" />
              <div className="absolute -right-4 -top-6 h-44 w-44 rounded-full border border-cream/10" />
              <div className="absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-moss/20 blur-3xl" />
            </div>

            <div className="relative max-w-2xl">
              <p className="eyebrow eyebrow-light">{t.cta.eyebrow}</p>
              <h2 className="mt-4 text-[1.9rem] font-light leading-[1.08] tracking-[-0.035em] text-cream sm:text-[2.6rem]">
                {t.cta.title}
              </h2>
              <p className="mt-4 max-w-xl text-[14px] leading-relaxed text-cream/70">
                {t.cta.lead}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/app" className="btn btn-cream">
                  {t.cta.primary}
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
                <a href="#faq" className="btn btn-outline-light">
                  {t.cta.secondary}
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line/80 py-12">
        <div
          className={`${CONTAINER} flex flex-col gap-10 sm:flex-row sm:items-start sm:justify-between`}
        >
          <div className="max-w-xs">
            <Brand />
            <p className="mt-4 text-[12.5px] leading-relaxed text-ink-soft">
              {t.footer.tagline}
            </p>
            <p className="mt-4 text-[11px] text-ink-faint">{t.footer.made}</p>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:gap-16">
            <div>
              <p className="eyebrow">{t.footer.product}</p>
              <ul className="mt-4 space-y-2.5 text-[12.5px] text-ink-soft">
                <li>
                  <a href="#how" className="transition-colors hover:text-sage-dark">
                    {t.nav.how}
                  </a>
                </li>
                <li>
                  <a
                    href="#pricing"
                    className="transition-colors hover:text-sage-dark"
                  >
                    {t.nav.pricing}
                  </a>
                </li>
                <li>
                  <a href="#faq" className="transition-colors hover:text-sage-dark">
                    {t.nav.faq}
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className="eyebrow">{t.footer.workspace}</p>
              <ul className="mt-4 space-y-2.5 text-[12.5px] text-ink-soft">
                {[
                  { href: "/app", label: t.app.home },
                  { href: "/app/search", label: t.app.search },
                  { href: "/app/campaigns", label: t.app.campaigns },
                  { href: "/app/chats", label: t.app.chats },
                ].map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="inline-flex items-center gap-1 transition-colors hover:text-sage-dark"
                    >
                      {link.label}
                      <ArrowUpRightIcon className="h-3 w-3 opacity-60" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className={`${CONTAINER} mt-10 border-t border-line/70 pt-6`}>
          <div className="flex flex-col gap-3 text-[11px] text-ink-faint sm:flex-row sm:items-center sm:justify-between">
            <p>{t.footer.rights}</p>
            <nav aria-label={t.footer.legal} className="flex gap-5">
              <Link href="/terms" className="transition-colors hover:text-sage-dark">
                {t.footer.terms}
              </Link>
              <Link href="/privacy" className="transition-colors hover:text-sage-dark">
                {t.footer.privacy}
              </Link>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
