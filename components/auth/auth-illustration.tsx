const PALETTE = {
  cream: "#faf7f2",
  surface: "#fffdf8",
  blush: "#e4ebe2",
  rose: "#a7b8a7",
  coral: "#c9bdaf",
  plum: "#6b7f6e",
  wine: "#3d4b41",
} as const;

/**
 * Flat illustration for the auth pages: one creator post, a campaign brief,
 * a chat thread and a performance card — the four objects a Collabo
 * collaboration is made of. Drawn by hand so server and client markup match.
 */
export function AuthIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 600 700"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      focusable="false"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="collabo-auth-art-bg" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#f1f4ec" />
          <stop offset="1" stopColor="#cbd8c9" />
        </linearGradient>
      </defs>

      {/* background and soft decorative circles */}
      <rect width="600" height="700" fill="url(#collabo-auth-art-bg)" />
      <circle cx="498" cy="84" r="150" fill={PALETTE.cream} opacity={0.45} />
      <circle cx="88" cy="618" r="176" fill={PALETTE.surface} opacity={0.28} />
      <circle cx="504" cy="80" r="32" fill={PALETTE.cream} opacity={0.85} />
      <circle cx="120" cy="66" r="6" fill={PALETTE.wine} opacity={0.22} />
      <circle cx="176" cy="98" r="4" fill={PALETTE.wine} opacity={0.18} />
      <circle cx="330" cy="54" r="5" fill={PALETTE.wine} opacity={0.18} />
      <circle cx="560" cy="300" r="5" fill={PALETTE.cream} opacity={0.6} />

      {/* campaign brief card */}
      <g transform="rotate(-4 103 245)">
        <rect
          x="34"
          y="178"
          width="146"
          height="150"
          rx="20"
          fill={PALETTE.wine}
          opacity={0.07}
        />
        <rect
          x="30"
          y="170"
          width="146"
          height="150"
          rx="20"
          fill={PALETTE.cream}
        />
        <rect
          x="46"
          y="186"
          width="56"
          height="16"
          rx="8"
          fill={PALETTE.coral}
          opacity={0.9}
        />
        <rect
          x="46"
          y="216"
          width="86"
          height="8"
          rx="4"
          fill={PALETTE.wine}
          opacity={0.7}
        />
        <rect
          x="46"
          y="233"
          width="108"
          height="8"
          rx="4"
          fill={PALETTE.wine}
          opacity={0.32}
        />
        <rect
          x="46"
          y="250"
          width="64"
          height="8"
          rx="4"
          fill={PALETTE.wine}
          opacity={0.32}
        />
        <rect
          x="46"
          y="272"
          width="108"
          height="1.5"
          rx="0.75"
          fill={PALETTE.wine}
          opacity={0.14}
        />
        <circle
          cx="90"
          cy="290"
          r="9"
          fill={PALETTE.rose}
          stroke={PALETTE.cream}
          strokeWidth="2.5"
        />
        <circle
          cx="72"
          cy="290"
          r="9"
          fill={PALETTE.plum}
          stroke={PALETTE.cream}
          strokeWidth="2.5"
        />
        <circle
          cx="54"
          cy="290"
          r="9"
          fill={PALETTE.coral}
          stroke={PALETTE.cream}
          strokeWidth="2.5"
        />
        <circle cx="176" cy="306" r="14" fill={PALETTE.plum} />
        <path
          d="M169 306 l5 5 l9 -10"
          fill="none"
          stroke={PALETTE.cream}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* chat thread */}
      <g>
        <rect
          x="430"
          y="196"
          width="126"
          height="48"
          rx="16"
          fill={PALETTE.wine}
          opacity={0.07}
        />
        <rect
          x="430"
          y="190"
          width="126"
          height="48"
          rx="16"
          fill={PALETTE.plum}
        />
        <path d="M446 238 l0 12 l12 -12 z" fill={PALETTE.plum} />
        <circle cx="470" cy="214" r="4.5" fill={PALETTE.cream} opacity={0.9} />
        <circle cx="490" cy="214" r="4.5" fill={PALETTE.cream} opacity={0.9} />
        <circle cx="510" cy="214" r="4.5" fill={PALETTE.cream} opacity={0.9} />
      </g>

      {/* reply bubble */}
      <g>
        <rect
          x="42"
          y="380"
          width="134"
          height="48"
          rx="16"
          fill={PALETTE.wine}
          opacity={0.06}
        />
        <rect
          x="42"
          y="372"
          width="134"
          height="48"
          rx="16"
          fill={PALETTE.surface}
        />
        <path d="M156 420 l0 12 l-12 -12 z" fill={PALETTE.surface} />
        <circle cx="80" cy="396" r="4.5" fill={PALETTE.wine} opacity={0.4} />
        <circle cx="100" cy="396" r="4.5" fill={PALETTE.wine} opacity={0.4} />
        <circle cx="120" cy="396" r="4.5" fill={PALETTE.wine} opacity={0.4} />
      </g>

      {/* creator post card — the middle of the composition */}
      <g>
        <rect
          x="211"
          y="142"
          width="190"
          height="370"
          rx="26"
          fill={PALETTE.wine}
          opacity={0.08}
        />
        <rect
          x="205"
          y="130"
          width="190"
          height="370"
          rx="26"
          fill={PALETTE.surface}
        />

        {/* profile row */}
        <circle
          cx="241"
          cy="168"
          r="17"
          fill={PALETTE.coral}
          stroke={PALETTE.rose}
          strokeWidth="2.5"
        />
        <circle cx="241" cy="168" r="6" fill={PALETTE.cream} opacity={0.7} />
        <rect
          x="267"
          y="158"
          width="98"
          height="10"
          rx="5"
          fill={PALETTE.wine}
          opacity={0.78}
        />
        <rect
          x="267"
          y="175"
          width="62"
          height="7"
          rx="3.5"
          fill={PALETTE.wine}
          opacity={0.35}
        />

        {/* media grid */}
        <rect
          x="221"
          y="202"
          width="158"
          height="150"
          rx="16"
          fill={PALETTE.blush}
        />
        <rect x="229" y="210" width="66" height="64" rx="10" fill={PALETTE.plum} />
        <rect x="303" y="210" width="66" height="64" rx="10" fill={PALETTE.coral} />
        <rect x="229" y="282" width="66" height="64" rx="10" fill={PALETTE.rose} />
        <rect
          x="303"
          y="282"
          width="66"
          height="64"
          rx="10"
          fill={PALETTE.wine}
          opacity={0.9}
        />
        <circle cx="299" cy="278" r="19" fill={PALETTE.cream} opacity={0.94} />
        <path d="M293 268 l15 10 l-15 10 z" fill={PALETTE.wine} />

        {/* caption */}
        <rect
          x="221"
          y="368"
          width="132"
          height="9"
          rx="4.5"
          fill={PALETTE.wine}
          opacity={0.55}
        />
        <rect
          x="221"
          y="385"
          width="92"
          height="9"
          rx="4.5"
          fill={PALETTE.wine}
          opacity={0.26}
        />

        {/* call to action */}
        <rect x="221" y="412" width="158" height="40" rx="20" fill={PALETTE.plum} />
        <rect
          x="262"
          y="428"
          width="76"
          height="8"
          rx="4"
          fill={PALETTE.cream}
          opacity={0.92}
        />

        {/* the three sides of a collaboration */}
        <circle
          cx="274"
          cy="470"
          r="12"
          fill={PALETTE.rose}
          stroke={PALETTE.surface}
          strokeWidth="3"
        />
        <circle
          cx="254"
          cy="470"
          r="12"
          fill={PALETTE.plum}
          stroke={PALETTE.surface}
          strokeWidth="3"
        />
        <circle
          cx="234"
          cy="470"
          r="12"
          fill={PALETTE.coral}
          stroke={PALETTE.surface}
          strokeWidth="3"
        />
      </g>

      {/* performance card */}
      <g transform="rotate(4 488 432)">
        <rect
          x="418"
          y="360"
          width="148"
          height="160"
          rx="20"
          fill={PALETTE.wine}
          opacity={0.07}
        />
        <rect
          x="414"
          y="352"
          width="148"
          height="160"
          rx="20"
          fill={PALETTE.surface}
        />
        <rect
          x="430"
          y="372"
          width="60"
          height="8"
          rx="4"
          fill={PALETTE.wine}
          opacity={0.68}
        />
        <rect
          x="430"
          y="386"
          width="38"
          height="6"
          rx="3"
          fill={PALETTE.wine}
          opacity={0.3}
        />
        <rect
          x="430"
          y="442"
          width="20"
          height="54"
          rx="6"
          fill={PALETTE.rose}
        />
        <rect
          x="458"
          y="428"
          width="20"
          height="68"
          rx="6"
          fill={PALETTE.coral}
        />
        <rect x="486" y="412" width="20" height="84" rx="6" fill={PALETTE.plum} />
        <rect
          x="514"
          y="438"
          width="20"
          height="58"
          rx="6"
          fill={PALETTE.wine}
          opacity={0.75}
        />
        <rect
          x="430"
          y="502"
          width="104"
          height="2"
          rx="1"
          fill={PALETTE.wine}
          opacity={0.14}
        />
      </g>

      {/* table-like base line */}
      <rect
        x="64"
        y="560"
        width="472"
        height="9"
        rx="4.5"
        fill={PALETTE.wine}
        opacity={0.1}
      />
    </svg>
  );
}
