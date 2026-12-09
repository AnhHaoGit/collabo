const C = {
  surface: "var(--color-white)",
  cream: "var(--color-cream)",
  line: "var(--color-line)",
  mist: "var(--color-mist)",
  moss: "var(--color-moss)",
  sage: "var(--color-sage)",
  ink: "var(--color-ink)",
  sand: "var(--color-sand)",
} as const;

/**
 * Campaign board: one row per booking with its own progress. Drawn with theme
 * tokens so it follows the light and dark palette.
 */
export function CampaignBoardArt({ className }: { className?: string }) {
  const rows = [
    { y: 84, label: 128, progress: 0.92, status: C.sage },
    { y: 158, label: 104, progress: 0.66, status: C.moss },
    { y: 232, label: 146, progress: 0.34, status: C.sand },
  ];

  return (
    <svg
      viewBox="0 0 560 400"
      className={className}
      role="img"
      aria-label="A campaign board with three bookings and their progress"
    >
      <rect width="560" height="400" rx="26" fill={C.surface} />
      <rect
        width="560"
        height="400"
        rx="26"
        fill="none"
        stroke={C.line}
        strokeWidth="1.5"
      />

      <rect x="20" y="20" width="26" height="26" rx="9" fill={C.sage} />
      <circle
        cx="33"
        cy="33"
        r="6.4"
        fill="none"
        stroke="var(--color-cream)"
        strokeWidth="2"
      />
      <rect x="58" y="23" width="112" height="8" rx="4" fill={C.ink} opacity="0.3" />
      <rect x="58" y="38" width="72" height="6" rx="3" fill={C.ink} opacity="0.13" />

      <rect x="404" y="22" width="136" height="24" rx="12" fill={C.mist} />
      <rect x="420" y="31" width="74" height="6" rx="3" fill={C.sage} opacity="0.85" />
      <circle cx="518" cy="34" r="5" fill={C.sage} />

      <line x1="20" y1="68" x2="540" y2="68" stroke={C.line} strokeWidth="1.5" />

      {rows.map((row) => (
        <g key={row.y}>
          <rect
            x="20"
            y={row.y}
            width="520"
            height="62"
            rx="18"
            fill={C.cream}
            stroke={C.line}
            strokeWidth="1.2"
          />
          <circle cx="54" cy={row.y + 31} r="15" fill={C.mist} />
          <circle cx="54" cy={row.y + 26} r="4.6" fill={C.sage} opacity="0.7" />
          <path
            d={`M44 ${row.y + 43}a10 10 0 0 1 20 0`}
            fill={C.sage}
            opacity="0.7"
          />

          <rect
            x="80"
            y={row.y + 20}
            width={row.label}
            height="7"
            rx="3.5"
            fill={C.ink}
            opacity="0.26"
          />
          <rect
            x="80"
            y={row.y + 35}
            width={row.label * 0.6}
            height="6"
            rx="3"
            fill={C.ink}
            opacity="0.12"
          />

          <rect
            x="300"
            y={row.y + 20}
            width="82"
            height="20"
            rx="10"
            fill={row.status}
            opacity="0.16"
          />
          <rect
            x="313"
            y={row.y + 27}
            width="56"
            height="6"
            rx="3"
            fill={row.status}
            opacity="0.9"
          />

          <rect
            x="410"
            y={row.y + 27}
            width="78"
            height="6"
            rx="3"
            fill={C.mist}
          />
          <rect
            x="410"
            y={row.y + 27}
            width={78 * row.progress}
            height="6"
            rx="3"
            fill={C.sage}
          />
        </g>
      ))}

      <line x1="20" y1="306" x2="540" y2="306" stroke={C.line} strokeWidth="1.5" />

      <rect x="20" y="322" width="92" height="8" rx="4" fill={C.ink} opacity="0.22" />
      <rect x="20" y="338" width="134" height="6" rx="3" fill={C.ink} opacity="0.11" />

      <g>
        {[18, 28, 22, 36, 30, 42].map((height, index) => (
          <rect
            key={height}
            x={330 + index * 26}
            y={386 - height}
            width="14"
            height={height}
            rx="5"
            fill={index % 2 === 0 ? C.sage : C.moss}
            opacity={index % 2 === 0 ? 0.85 : 0.55}
          />
        ))}
        <line
          x1="322"
          y1="387"
          x2="528"
          y2="387"
          stroke={C.line}
          strokeWidth="1.5"
        />
      </g>

      <rect x="20" y="362" width="62" height="20" rx="10" fill={C.mist} />
      <rect x="32" y="369" width="38" height="6" rx="3" fill={C.sage} opacity="0.8" />
      <rect x="90" y="362" width="54" height="20" rx="10" fill={C.mist} />
      <rect x="102" y="369" width="30" height="6" rx="3" fill={C.moss} opacity="0.9" />
    </svg>
  );
}

/**
 * Reconciliation card: confirmed rows on the left, a revenue ring on the right.
 */
export function RevenueArt({ className }: { className?: string }) {
  const rows = [130, 174, 218];

  return (
    <svg
      viewBox="0 0 440 300"
      className={className}
      role="img"
      aria-label="Reconciliation rows next to a revenue ring"
    >
      <rect width="440" height="300" rx="24" fill={C.surface} />
      <rect
        width="440"
        height="300"
        rx="24"
        fill="none"
        stroke={C.line}
        strokeWidth="1.5"
      />

      <rect x="20" y="22" width="96" height="8" rx="4" fill={C.ink} opacity="0.28" />
      <rect x="20" y="38" width="64" height="6" rx="3" fill={C.ink} opacity="0.12" />

      <circle cx="352" cy="86" r="42" fill="none" stroke={C.mist} strokeWidth="12" />
      <path
        d="M352 44a42 42 0 0 1 29.7 71.7"
        fill="none"
        stroke={C.sage}
        strokeWidth="12"
        strokeLinecap="round"
      />
      <circle cx="352" cy="86" r="26" fill={C.cream} />
      <rect x="336" y="80" width="32" height="7" rx="3.5" fill={C.sage} opacity="0.8" />
      <rect x="342" y="93" width="20" height="5" rx="2.5" fill={C.ink} opacity="0.15" />

      {rows.map((y, index) => (
        <g key={y}>
          <rect
            x="20"
            y={y}
            width="252"
            height="34"
            rx="12"
            fill={C.cream}
            stroke={C.line}
            strokeWidth="1.1"
          />
          <rect
            x="30"
            y={y + 9}
            width="16"
            height="16"
            rx="5"
            fill={C.sage}
            opacity={index === 2 ? 0.2 : 0.9}
          />
          {index === 2 ? null : (
            <path
              d={`m34 ${y + 17} 3.4 3.4 6-6.4`}
              fill="none"
              stroke="var(--color-cream)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          <rect
            x="56"
            y={y + 13}
            width={96 - index * 12}
            height="7"
            rx="3.5"
            fill={C.ink}
            opacity="0.22"
          />
          <rect
            x="188"
            y={y + 13}
            width="62"
            height="7"
            rx="3.5"
            fill={C.sage}
            opacity={index === 2 ? 0.35 : 0.75}
          />
        </g>
      ))}

      <line x1="20" y1="266" x2="286" y2="266" stroke={C.line} strokeWidth="1.4" />
      <rect x="20" y="276" width="88" height="6" rx="3" fill={C.ink} opacity="0.12" />
      <rect x="230" y="274" width="56" height="9" rx="4.5" fill={C.sage} opacity="0.8" />

      <rect x="300" y="246" width="120" height="34" rx="14" fill={C.mist} />
      <rect x="314" y="256" width="42" height="6" rx="3" fill={C.sage} opacity="0.85" />
      <rect x="364" y="256" width="42" height="6" rx="3" fill={C.ink} opacity="0.18" />
    </svg>
  );
}
