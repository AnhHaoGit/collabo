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

export function UserIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="8.4" r="3.4" />
      <path d="M5.4 19.6c0-3.1 2.9-5.2 6.6-5.2s6.6 2.1 6.6 5.2" />
    </Svg>
  );
}

export function UsersIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="9.4" cy="8.6" r="3" />
      <path d="M3.6 19.2c0-2.7 2.6-4.5 5.8-4.5s5.8 1.8 5.8 4.5" />
      <path d="M16 5.9a3 3 0 0 1 0 5.4M17.4 14.8c1.8.5 3 1.9 3 4.4" />
    </Svg>
  );
}

export function MailIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <rect x="3.8" y="5.6" width="16.4" height="12.8" rx="2.2" />
      <path d="m4.6 7.4 7.4 5.2 7.4-5.2" />
    </Svg>
  );
}

export function PhoneIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M7.4 4.4 9.6 8l-1.9 1.7c.7 2.2 2.4 3.9 4.6 4.6l1.7-1.9 3.6 2.2-.6 2.7a1.7 1.7 0 0 1-1.9 1.3C9.5 17.8 6.2 14.5 5.2 6.9a1.7 1.7 0 0 1 1.3-1.9l.9-.6Z" />
    </Svg>
  );
}

export function MapPinIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M12 20.2c4-4.2 6-7.3 6-9.9a6 6 0 1 0-12 0c0 2.6 2 5.7 6 9.9Z" />
      <circle cx="12" cy="10.1" r="2.2" />
    </Svg>
  );
}

export function BuildingIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M5.4 20.2V5.4a1.6 1.6 0 0 1 1.6-1.6h7a1.6 1.6 0 0 1 1.6 1.6v14.8" />
      <path d="M15.6 9.6h2.4a1.6 1.6 0 0 1 1.6 1.6v9M3.6 20.2h16.8" />
      <path d="M8.4 7.6h4.2M8.4 10.8h4.2M8.4 14h4.2" />
    </Svg>
  );
}

export function PencilIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M4.6 19.4h3.2L18 9.2a2.2 2.2 0 0 0-3.2-3.2L4.6 16.2v3.2Z" />
      <path d="m13.6 7.2 3.2 3.2" />
    </Svg>
  );
}

export function TrashIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M4.8 6.8h14.4M9.4 6.8V5a1.2 1.2 0 0 1 1.2-1.2h2.8A1.2 1.2 0 0 1 14.6 5v1.8" />
      <path d="M6.6 6.8 7.4 19a1.4 1.4 0 0 0 1.4 1.2h6.4A1.4 1.4 0 0 0 16.6 19l.8-12.2M10.2 10.4v6M13.8 10.4v6" />
    </Svg>
  );
}

export function PlusIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M12 5.4v13.2M5.4 12h13.2" />
    </Svg>
  );
}

export function LinkIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M10 14a3.6 3.6 0 0 0 5.1 0l3.2-3.2a3.6 3.6 0 0 0-5.1-5.1L11.6 7.3" />
      <path d="M14 10a3.6 3.6 0 0 0-5.1 0l-3.2 3.2a3.6 3.6 0 0 0 5.1 5.1l1.6-1.6" />
    </Svg>
  );
}

export function BriefcaseIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <rect x="3.8" y="7.6" width="16.4" height="11.6" rx="2" />
      <path d="M9.4 7.6V6a1.6 1.6 0 0 1 1.6-1.6h2a1.6 1.6 0 0 1 1.6 1.6v1.6M3.8 12.2h16.4" />
    </Svg>
  );
}

export function ArrowLeftIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M19.5 12h-14m0 0 5.2-5.2M5.5 12l5.2 5.2" />
    </Svg>
  );
}

export function ShoppingBagIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M5.6 8.4h12.8l-1 10.4a1.6 1.6 0 0 1-1.6 1.4H8.2a1.6 1.6 0 0 1-1.6-1.4l-1-10.4Z" />
      <path d="M9 8.4V6.8a3 3 0 0 1 6 0v1.6" />
    </Svg>
  );
}

export function CameraIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M4.2 8.6h2.6l1.4-2h7.6l1.4 2h2.6a1.6 1.6 0 0 1 1.6 1.6v7.2a1.6 1.6 0 0 1-1.6 1.6H4.2a1.6 1.6 0 0 1-1.6-1.6v-7.2a1.6 1.6 0 0 1 1.6-1.6Z" />
      <circle cx="12" cy="13.8" r="3.2" />
    </Svg>
  );
}

export function CheckCircleIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="12" r="8.2" />
      <path d="m8.6 12.2 2.4 2.4 4.4-4.6" />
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

export function CalendarIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2.4" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </Svg>
  );
}

export function TodoIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="m7.6 9.4 1.5 1.5 2.6-2.8M13.6 9.6h3M7.6 15h3M13.6 15h3" />
    </Svg>
  );
}

export function NoteIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M20 13.6V6.4A2.4 2.4 0 0 0 17.6 4H6.4A2.4 2.4 0 0 0 4 6.4v11.2A2.4 2.4 0 0 0 6.4 20h7.2L20 13.6Z" />
      <path d="M13.6 20v-4a2.4 2.4 0 0 1 2.4-2.4h4M8 8.6h8M8 12h4" />
    </Svg>
  );
}

export function MoreIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="7.5" cy="7.5" r="2.4" />
      <circle cx="16.5" cy="7.5" r="2.4" />
      <circle cx="7.5" cy="16.5" r="2.4" />
      <circle cx="16.5" cy="16.5" r="2.4" />
    </Svg>
  );
}

export function BillingIcon({ className }: IconProps) {
  return (
    <Svg className={className}>
      <rect x="3.4" y="5.6" width="17.2" height="12.8" rx="2.4" />
      <path d="M3.4 10h17.2M7 14.8h3.4" />
    </Svg>
  );
}
