type IconProps = { size?: number };

function base(size: number) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
}

export function PlusIcon({ size = 18 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function PlayIcon({ size = 16 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function StopIcon({ size = 16 }: IconProps) {
  return (
    <svg {...base(size)}>
      <rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function TrashIcon({ size = 17 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v6M14 11v6" />
    </svg>
  );
}

export function PencilIcon({ size = 17 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
    </svg>
  );
}

/** The gold apple of Discord, with a clock face and a shuffle symbol for hands. */
export function BedlamMark({ size = 40 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" fill="none" aria-hidden>
      <defs>
        <linearGradient id="bedlam-apple" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#ffe2a0" />
          <stop offset="0.55" stopColor="#ffc25e" />
          <stop offset="1" stopColor="#ff9a3f" />
        </linearGradient>
      </defs>
      <g transform="translate(-116 -157) scale(1.45)">
        <path
          d="M256 196 C238 166 202 156 178 168 C146 184 128 224 132 274 C136 334 158 396 192 428 C214 448 236 456 256 444 C276 456 298 448 320 428 C354 396 376 334 380 274 C384 224 366 184 334 168 C310 156 274 166 256 196 Z"
          fill="url(#bedlam-apple)"
        />
        <path
          d="M252 188 C252 168 256 148 268 134"
          stroke="#6b3f0e"
          strokeWidth="18"
          strokeLinecap="round"
        />
        <path
          d="M270 144 C292 114 334 106 356 118 C344 154 302 172 270 144 Z"
          fill="#6f9741"
        />
        <circle cx="256" cy="320" r="94" fill="#fff3d6" fillOpacity="0.94" />
        <circle
          cx="256"
          cy="320"
          r="94"
          stroke="#7a4a12"
          strokeOpacity="0.55"
          strokeWidth="12"
        />
        <g stroke="#7a4a12" strokeOpacity="0.6" strokeWidth="10" strokeLinecap="round">
          <path d="M256 234v12" />
          <path d="M256 394v12" />
          <path d="M330 320h12" />
          <path d="M170 320h12" />
        </g>
        <g
          transform="translate(196 260) scale(5)"
          stroke="#2a1704"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m18 14 4 4-4 4" />
          <path d="m18 2 4 4-4 4" />
          <path d="M2 18h2a4 4 0 0 0 3.3-1.7l5.4-8.6A4 4 0 0 1 16 6h6" />
          <path d="M2 6h2a4 4 0 0 1 3.6 2.2" />
          <path d="M22 18h-6a4 4 0 0 1-3.3-1.8l-.4-.5" />
        </g>
      </g>
    </svg>
  );
}

export function ShuffleIcon({ size = 16 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="m18 14 4 4-4 4" />
      <path d="m18 2 4 4-4 4" />
      <path d="M2 18h2a4 4 0 0 0 3.3-1.7l5.4-8.6A4 4 0 0 1 16 6h6" />
      <path d="M2 6h2a4 4 0 0 1 3.6 2.2" />
      <path d="M22 18h-6a4 4 0 0 1-3.3-1.8l-.4-.5" />
    </svg>
  );
}

export function LoopIcon({ size = 16 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="m17 2 4 4-4 4" />
      <path d="M3 11V9a4 4 0 0 1 4-4h14" />
      <path d="m7 22-4-4 4-4" />
      <path d="M21 13v2a4 4 0 0 1-4 4H3" />
    </svg>
  );
}

export function BellIcon({ size = 18 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M6 8a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6" />
      <path d="M10.3 21a2 2 0 0 0 3.4 0" />
    </svg>
  );
}

export function XIcon({ size = 18 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export function VolumeIcon({ size = 16 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M11 5 6 9H3v6h3l5 4z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  );
}

export function CheckIcon({ size = 12 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="m5 12.5 4.5 4.5L19 7" />
    </svg>
  );
}

export function ClockIcon({ size = 16 }: IconProps) {
  return (
    <svg {...base(size)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5.5l3.5 2" />
    </svg>
  );
}

export function TimerIcon({ size = 16 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M7 2h10M7 22h10" />
      <path d="M8 2v4.2a4 4 0 0 0 1.2 2.9L12 12l-2.8 2.9A4 4 0 0 0 8 17.8V22" />
      <path d="M16 2v4.2a4 4 0 0 1-1.2 2.9L12 12l2.8 2.9a4 4 0 0 1 1.2 2.9V22" />
    </svg>
  );
}

export function StopwatchIcon({ size = 16 }: IconProps) {
  return (
    <svg {...base(size)}>
      <circle cx="12" cy="14" r="8" />
      <path d="M12 14l3-3" />
      <path d="M10 2h4M18.5 5.5 20 4" />
    </svg>
  );
}

export function PauseIcon({ size = 14 }: IconProps) {
  return (
    <svg {...base(size)}>
      <rect x="7" y="5" width="3.5" height="14" rx="1.2" fill="currentColor" stroke="none" />
      <rect x="13.5" y="5" width="3.5" height="14" rx="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function ResetIcon({ size = 15 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M3 12a9 9 0 1 0 3.2-6.9L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

export function FlagIcon({ size = 15 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M5 21V4" />
      <path d="M5 4h12l-2 4 2 4H5" />
    </svg>
  );
}

export function CopyIcon({ size = 16 }: IconProps) {
  return (
    <svg {...base(size)}>
      <rect x="9" y="9" width="11" height="11" rx="2.2" />
      <path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H6a3 3 0 0 0-3 3v6.5A2.5 2.5 0 0 0 5.5 15" />
    </svg>
  );
}

export function SettingsIcon({ size = 16 }: IconProps) {
  return (
    <svg {...base(size)}>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.4 1z" />
    </svg>
  );
}
