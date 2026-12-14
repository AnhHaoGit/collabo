import Link from "next/link";

/** Never ticked in advance: the member has to agree themselves. */
export function AcceptTerms({ checked, error, onChange }: { checked: boolean; error?: string; onChange: (next: boolean) => void }) {
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-2.5 text-[12.5px] leading-relaxed text-ink-soft">
        <input
          type="checkbox"
          name="acceptTerms"
          className="mt-0.5 h-4 w-4 shrink-0 accent-sage"
          checked={checked}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "accept-terms-error" : undefined}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>
          I have read and agree to the{" "}
          <Link href="/terms" target="_blank" className="link">
            Terms of Service
          </Link>{" "}
          and the{" "}
          <Link href="/privacy" target="_blank" className="link">
            Privacy Policy
          </Link>
          .
        </span>
      </label>
      {error ? (
        <p id="accept-terms-error" className="field-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
