type IconProps = {
  className?: string;
};

function Svg({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function HomeIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M4 10.4 12 4l8 6.4V19a1.6 1.6 0 0 1-1.6 1.6H15V15H9v5.6H5.6A1.6 1.6 0 0 1 4 19v-8.6Z" />
    </Svg>
  );
}

export function SearchIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="11" cy="11" r="6.4" />
      <path d="m16 16 3.6 3.6" />
    </Svg>
  );
}

export function CampaignsIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <rect x="4" y="4" width="6.6" height="6.6" rx="2" />
      <rect x="13.4" y="4" width="6.6" height="6.6" rx="2" />
      <rect x="4" y="13.4" width="6.6" height="6.6" rx="2" />
      <rect x="13.4" y="13.4" width="6.6" height="6.6" rx="2" />
    </Svg>
  );
}

export function HeartIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M12 19.4s-6.8-4-6.8-8.6a3.9 3.9 0 0 1 6.8-2.6 3.9 3.9 0 0 1 6.8 2.6c0 4.6-6.8 8.6-6.8 8.6Z" />
    </Svg>
  );
}

export function ChatIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M20 12.6c0 3.4-3.6 6.1-8 6.1a9.7 9.7 0 0 1-2.4-.3L5 20l1-3.3A5.7 5.7 0 0 1 4 12.6c0-3.4 3.6-6.1 8-6.1s8 2.7 8 6.1Z" />
    </Svg>
  );
}

export function FileIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M13.4 4H7.2A1.7 1.7 0 0 0 5.5 5.7v12.6A1.7 1.7 0 0 0 7.2 20h9.6a1.7 1.7 0 0 0 1.7-1.7V9.1L13.4 4Z" />
      <path d="M13.4 4v5.1h5.1" />
      <path d="M12 13v4M10 15h4" />
    </Svg>
  );
}

export function LogoutIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M15 5H6.8A1.8 1.8 0 0 0 5 6.8v10.4A1.8 1.8 0 0 0 6.8 19H15" />
      <path d="M14 12h6m0 0-2.4-2.4M20 12l-2.4 2.4" />
    </Svg>
  );
}

export function ArrowRightIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M4.5 12h14m0 0-5.2-5.2M18.5 12l-5.2 5.2" />
    </Svg>
  );
}

export function SparklesIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M12 4.5 13.6 9l4.5 1.6-4.5 1.6L12 16.7l-1.6-4.5L5.9 10.6 10.4 9 12 4.5Z" />
      <path d="M17.6 16.2l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7.7-1.9Z" />
    </Svg>
  );
}

export function StoreIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M4.5 9.6V18a1.6 1.6 0 0 0 1.6 1.6h11.8A1.6 1.6 0 0 0 19.5 18V9.6" />
      <path d="M3.6 9.6 5.4 5h13.2l1.8 4.6a2.8 2.8 0 0 1-5.2 1.9 2.8 2.8 0 0 1-5.2 0A2.8 2.8 0 0 1 3.6 9.6Z" />
      <path d="M9.6 19.6v-4.2h4.8v4.2" />
    </Svg>
  );
}

export function NetworkIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="6" r="2.6" />
      <circle cx="6.4" cy="17.4" r="2.6" />
      <circle cx="17.6" cy="17.4" r="2.6" />
      <path d="M10.7 8.4 7.5 15M13.3 8.4 16.5 15M9 17.4h6" />
    </Svg>
  );
}

export function CheckIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="m5 12.8 4.3 4.2L19 6.8" />
    </Svg>
  );
}

export function GoogleIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M21.6 12.23c0-.68-.06-1.33-.18-1.96H12v3.7h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.23c1.89-1.74 2.99-4.3 2.99-7.26Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 4.96-.9 6.61-2.42l-3.23-2.5c-.9.6-2.04.96-3.38.96-2.6 0-4.8-1.76-5.59-4.12H3.07v2.58A9.99 9.99 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.41 13.92a6 6 0 0 1 0-3.84V7.5H3.07a10 10 0 0 0 0 9l3.34-2.58Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.98c1.47 0 2.79.5 3.83 1.5l2.86-2.86A9.6 9.6 0 0 0 12 2a9.99 9.99 0 0 0-8.93 5.5l3.34 2.58C7.2 7.74 9.4 5.98 12 5.98Z"
      />
    </svg>
  );
}

export function SettingsIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="12" r="2.9" />
      <path d="M12 3.6v2M12 18.4v2M20.4 12h-2M5.6 12h-2M18 6l-1.4 1.4M7.4 16.6 6 18M18 18l-1.4-1.4M7.4 7.4 6 6" />
    </Svg>
  );
}

export function ShieldIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M12 3.8 5.6 6.3v5c0 4 2.6 7.3 6.4 8.9 3.8-1.6 6.4-4.9 6.4-8.9v-5L12 3.8Z" />
      <path d="m9.2 11.9 2 2 3.6-3.8" />
    </Svg>
  );
}

export function ScaleIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M12 4.4v15.2M7 19.6h10" />
      <path d="M4.4 8.2h15.2M8.4 8.2 5.2 14h6.4L8.4 8.2ZM15.6 8.2 12.4 14h6.4l-3.2-5.8Z" />
    </Svg>
  );
}

export function ChartIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M4.4 19.6h15.2" />
      <path d="M7.2 19.6v-7M12 19.6V6.4M16.8 19.6v-4.4" />
    </Svg>
  );
}

export function BoltIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M13.4 3.6 6.4 13.2h4.4l-1.2 7.2 7-9.6h-4.4l1.2-7.2Z" />
    </Svg>
  );
}

export function ClockIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M12 7.6V12l3 1.9" />
    </Svg>
  );
}

export function PlayIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M9.4 7.4 16 12l-6.6 4.6V7.4Z" />
    </Svg>
  );
}

export function GlobeIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M3.9 12h16.2M12 3.8c2.2 2.3 3.3 5.1 3.3 8.2s-1.1 5.9-3.3 8.2c-2.2-2.3-3.3-5.1-3.3-8.2S9.8 6.1 12 3.8Z" />
    </Svg>
  );
}

export function ArrowUpRightIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M7 17 17 7M9 7h8v8" />
    </Svg>
  );
}
