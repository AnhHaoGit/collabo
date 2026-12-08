import { AuthIllustration } from "@/components/auth/auth-illustration";

type AuthSplitProps = {
  caption: string;
  width?: "narrow" | "wide";
  children: React.ReactNode;
};

export function AuthSplit({
  caption,
  width = "narrow",
  children,
}: AuthSplitProps) {
  const isWide = width === "wide";

  return (
    <div className="min-h-dvh w-full">
      <div className="mx-auto flex min-h-dvh w-full max-w-[1400px] flex-col lg:flex-row lg:gap-10 lg:px-7 lg:py-7 xl:gap-14 xl:px-9">
        <aside
          className={`relative hidden lg:block lg:shrink-0 ${
            isWide ? "lg:w-[40%]" : "lg:w-[52%]"
          }`}
        >
          <div className="relative h-[calc(100dvh-3.5rem)] overflow-hidden rounded-[34px]">
            <AuthIllustration className="absolute inset-0 h-full w-full" />

            <div className="relative flex h-full flex-col justify-between p-7 xl:p-9">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2.5 rounded-full bg-white/85 px-3.5 py-2 text-[12px] font-medium text-sage-dark backdrop-blur">
                  <span className="grid h-5 w-5 place-items-center rounded-md bg-sage text-[10px] font-semibold text-cream">
                    c
                  </span>
                  collabo
                </span>
                <span className="rounded-full border border-white/60 bg-white/30 px-3 py-1.5 text-[10px] uppercase tracking-[0.2em] text-sage-dark/75 backdrop-blur">
                  Workspace
                </span>
              </div>

              <div className="rounded-[26px] border border-white/70 bg-cream/90 p-6 shadow-soft backdrop-blur-md">
                <p className="eyebrow">Collabo workflow</p>
                <p className="mt-3 max-w-[21rem] text-[1.1rem] font-light leading-snug text-ink">
                  {caption}
                </p>
                <p className="mt-4 text-[10px] uppercase tracking-[0.24em] text-ink-faint">
                  Brands · Agencies · KOL &amp; KOC
                </p>
              </div>
            </div>
          </div>
        </aside>

        <section className="flex min-h-dvh min-w-0 flex-1 flex-col justify-center px-6 py-10 sm:px-10 lg:min-h-0 lg:px-0 lg:py-12">
          <div className={isWide ? "w-full max-w-[720px]" : "w-full max-w-[430px]"}>
            {children}
          </div>
        </section>
      </div>
    </div>
  );
}
