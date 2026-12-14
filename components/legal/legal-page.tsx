import Link from "next/link";
import { Brand } from "@/components/brand";
import { LEGAL_DATE } from "@/lib/legal";

export type LegalSection = { id: string; title: string; body: (string | string[])[] };

/** A legal text: short paragraphs and lists, with a contents list to jump around. */
export function LegalPage({ title, intro, sections, other }: { title: string; intro: string; sections: LegalSection[]; other: { href: string; label: string } }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 pb-20 pt-8 sm:px-8">
      <header className="flex items-center justify-between gap-4">
        <Brand />
        <Link href={other.href} className="link text-[13px]">
          {other.label}
        </Link>
      </header>

      <main className="mt-12">
        <h1 className="text-[2rem] font-light leading-tight tracking-[-0.03em] text-ink sm:text-[2.6rem]">{title}</h1>
        <p className="mt-3 text-[13px] text-ink-faint">Last updated {LEGAL_DATE}</p>
        <p className="mt-6 text-[15px] leading-relaxed text-ink-soft">{intro}</p>

        <nav aria-label="Contents" className="mt-8 border-y border-line py-5">
          <ol className="grid gap-x-8 gap-y-2 text-[13.5px] sm:grid-cols-2">
            {sections.map((section, index) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="text-ink-soft transition-colors hover:text-sage-dark">
                  {index + 1}. {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {sections.map((section, index) => (
          <section key={section.id} id={section.id} className="scroll-mt-8 pt-10">
            <h2 className="text-[19px] font-medium tracking-[-0.01em] text-ink">
              {index + 1}. {section.title}
            </h2>
            {section.body.map((part) =>
              Array.isArray(part) ? (
                <ul key={part[0]} className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink-soft">
                  {part.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p key={part} className="mt-3 text-[15px] leading-relaxed text-ink-soft">
                  {part}
                </p>
              ),
            )}
          </section>
        ))}
      </main>
    </div>
  );
}
