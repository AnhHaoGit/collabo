import Link from "next/link";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5"
      aria-label="Collabo home"
    >
      <span className="brand-mark">c</span>
      <span className={`brand-word ${compact ? "hidden lg:inline" : ""}`}>
        collabo
      </span>
    </Link>
  );
}
