import Link from "next/link";
import { LogoMark } from "@/components/logo";

export function Brand({
  compact = false,
  href = "/",
}: {
  compact?: boolean;
  href?: string;
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5"
      aria-label="Collabo home"
    >
      <LogoMark className="h-8 w-8 shrink-0" />
      <span className={`brand-word ${compact ? "hidden lg:inline" : ""}`}>
        collabo
      </span>
    </Link>
  );
}
