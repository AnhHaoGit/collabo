import type { UserRole } from "@/lib/validation";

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
 * One small flat scene per role, drawn in the same language as the auth
 * illustration (soft disc, rounded cards, no text) so the role cards carry the
 * personality of the login/register artwork.
 */
export function RoleArt({ role }: { role: UserRole }) {
  if (role === "kol") {
    return (
      <svg viewBox="0 0 220 165" aria-hidden="true" focusable="false">
        <circle cx="110" cy="82" r="50" fill={PALETTE.blush} />
        <circle
          cx="110"
          cy="82"
          r="50"
          fill="none"
          stroke={PALETTE.rose}
          strokeWidth="4"
        />
        <rect x="86" y="46" width="48" height="76" rx="13" fill={PALETTE.wine} />
        <rect x="91" y="51" width="38" height="66" rx="9" fill={PALETTE.plum} />
        <path d="M105 79 l14 9 l-14 9 z" fill={PALETTE.cream} />
        <path
          d="M110 122 l-15 19 M110 122 l15 19 M110 122 l0 19"
          stroke={PALETTE.wine}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M46 44 v12 M40 50 h12"
          stroke={PALETTE.coral}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M176 36 v10 M171 41 h10"
          stroke={PALETTE.plum}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx="170" cy="86" r="4" fill={PALETTE.coral} />
        <rect
          x="26"
          y="94"
          width="40"
          height="20"
          rx="10"
          fill={PALETTE.surface}
        />
        <circle cx="39" cy="104" r="3.5" fill={PALETTE.plum} opacity={0.5} />
        <circle cx="49" cy="104" r="3.5" fill={PALETTE.plum} opacity={0.5} />
        <circle cx="59" cy="104" r="3.5" fill={PALETTE.plum} opacity={0.5} />
        <rect
          x="152"
          y="104"
          width="42"
          height="20"
          rx="10"
          fill={PALETTE.plum}
        />
        <circle cx="165" cy="114" r="3.5" fill={PALETTE.cream} opacity={0.85} />
        <circle cx="175" cy="114" r="3.5" fill={PALETTE.cream} opacity={0.85} />
        <circle cx="185" cy="114" r="3.5" fill={PALETTE.cream} opacity={0.85} />
      </svg>
    );
  }

  if (role === "brand") {
    return (
      <svg viewBox="0 0 220 165" aria-hidden="true" focusable="false">
        <defs>
          <clipPath id="collabo-role-brand-awning">
            <rect x="46" y="38" width="128" height="26" rx="9" />
          </clipPath>
        </defs>
        <ellipse cx="110" cy="88" rx="76" ry="54" fill={PALETTE.blush} />
        <rect x="52" y="56" width="116" height="68" rx="12" fill={PALETTE.surface} />
        <rect x="46" y="38" width="128" height="26" rx="9" fill={PALETTE.plum} />
        <g clipPath="url(#collabo-role-brand-awning)">
          <rect x="60" y="38" width="14" height="26" fill={PALETTE.cream} opacity="0.5" />
          <rect x="88" y="38" width="14" height="26" fill={PALETTE.cream} opacity="0.5" />
          <rect x="116" y="38" width="14" height="26" fill={PALETTE.cream} opacity="0.5" />
          <rect x="144" y="38" width="14" height="26" fill={PALETTE.cream} opacity="0.5" />
        </g>
        <rect x="62" y="76" width="24" height="20" rx="6" fill={PALETTE.rose} />
        <rect x="134" y="76" width="24" height="20" rx="6" fill={PALETTE.rose} />
        <rect x="96" y="86" width="28" height="38" rx="8" fill={PALETTE.wine} opacity="0.85" />
        <rect x="30" y="102" width="28" height="28" rx="7" fill={PALETTE.coral} />
        <rect x="41" y="102" width="6" height="28" fill={PALETTE.cream} opacity="0.85" />
        <rect x="158" y="112" width="26" height="22" rx="6" fill={PALETTE.rose} />
        <rect x="166" y="112" width="5" height="22" fill={PALETTE.cream} opacity="0.85" />
        <path
          d="M172 50 l14 8 l-14 8 z"
          fill={PALETTE.coral}
          opacity="0.9"
        />
        <rect x="28" y="136" width="164" height="5" rx="2.5" fill={PALETTE.wine} opacity="0.1" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 220 165" aria-hidden="true" focusable="false">
      <ellipse cx="110" cy="90" rx="76" ry="54" fill={PALETTE.blush} />
      <path
        d="M64 54 L156 62 L104 116 Z"
        fill="none"
        stroke={PALETTE.plum}
        strokeWidth="2.5"
        strokeDasharray="2 7"
        strokeLinecap="round"
        opacity="0.6"
      />
      <circle cx="64" cy="54" r="18" fill={PALETTE.coral} />
      <circle cx="64" cy="54" r="6" fill={PALETTE.cream} opacity="0.8" />
      <circle cx="156" cy="62" r="18" fill={PALETTE.rose} />
      <circle cx="156" cy="62" r="6" fill={PALETTE.cream} opacity="0.8" />
      <circle cx="104" cy="116" r="18" fill={PALETTE.plum} />
      <circle cx="104" cy="116" r="6" fill={PALETTE.cream} opacity="0.8" />
      <rect x="20" y="94" width="54" height="46" rx="11" fill={PALETTE.surface} />
      <rect x="30" y="104" width="34" height="5" rx="2.5" fill={PALETTE.wine} opacity="0.55" />
      <rect x="30" y="114" width="24" height="5" rx="2.5" fill={PALETTE.wine} opacity="0.28" />
      <rect x="30" y="124" width="30" height="5" rx="2.5" fill={PALETTE.wine} opacity="0.28" />
      <path
        d="M168 108 v22 M168 108 l-9 9 M168 108 l9 9"
        stroke={PALETTE.wine}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.65"
      />
      <path
        d="M186 42 v10 M181 47 h10"
        stroke={PALETTE.coral}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
