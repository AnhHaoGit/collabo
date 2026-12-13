import { useId } from "react";

type LogoMarkProps = {
  className?: string;
  tone?: "color" | "mono";
};

/**
 * Collabo mark: two rings that interlock — a brand and a creator — plus a spark
 * where they meet. The shape reads as two "c"s without drawing a letter.
 */
export function LogoMark({ className, tone = "color" }: LogoMarkProps) {
  const mono = tone === "mono";
  /* Its own id per logo: a hidden logo with the same id would leave the others without colour. */
  const gradientId = useId();

  return (
    <svg
      viewBox="0 0 40 40"
      className={className}
      role="img"
      aria-label="Collabo"
    >
      {mono ? null : (
        <defs>
          <linearGradient
            id={gradientId}
            x1="4"
            y1="2"
            x2="36"
            y2="38"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#7d9380" />
            <stop offset="0.55" stopColor="#6b7f6e" />
            <stop offset="1" stopColor="#3d4b41" />
          </linearGradient>
        </defs>
      )}

      <rect
        width="40"
        height="40"
        rx="13"
        fill={mono ? "currentColor" : `url(#${gradientId})`}
      />
      {mono ? (
        <g stroke="#FAF7F2" strokeWidth="2.1" fill="none">
          <circle cx="16.2" cy="20" r="6.6" />
          <circle cx="23.8" cy="20" r="6.6" opacity="0.55" />
        </g>
      ) : (
        <g fill="none" strokeWidth="2.1">
          <circle cx="16.2" cy="20" r="6.6" stroke="#FAF7F2" />
          <circle cx="23.8" cy="20" r="6.6" stroke="#D9E1D9" opacity="0.72" />
        </g>
      )}

      <path
        d="M20 16.6c.55 1.86 1.54 2.85 3.4 3.4-1.86.55-2.85 1.54-3.4 3.4-.55-1.86-1.54-2.85-3.4-3.4 1.86-.55 2.85-1.54 3.4-3.4Z"
        fill={mono ? "#FAF7F2" : "#C9BDAF"}
      />
    </svg>
  );
}
