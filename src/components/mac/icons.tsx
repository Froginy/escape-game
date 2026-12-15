/*
 * Desktop icons, drawn for the game (no Apple artwork): a plain apple
 * silhouette for the boot screen and the menu bar, and simple app icons.
 */

/** Apple silhouette: two lobes, a bite on the right, a leaf. viewBox 0 0 100 120. */
export const APPLE_PATH =
  "M66.5 30.5c-6.4 0-11.5 3.9-15.6 3.9-4.4 0-9.4-3.8-16-3.8C23.1 30.6 11 40.4 11 59.2 11 71 15.6 83.5 21.2 91.4c4.8 6.7 9 12.2 15.1 12.2 6 0 8.3-3.9 15.6-3.9 7.4 0 9.1 3.9 15.6 3.9 6.4 0 10.7-5.9 14.7-11.6 4.5-6.5 6.4-12.9 6.5-13.2-.4-.1-12.6-4.9-12.6-18.9 0-12 9.8-17.4 10.4-17.8-6.3-9.2-16-10.2-19.3-10.4-.2 0-.5-.1-.7-.1ZM63.6 22.8c3.2-3.9 5.4-9.2 4.8-14.6-4.6.2-10.3 3.1-13.6 7-3 3.4-5.6 8.9-4.9 14.1 5.1.4 10.4-2.6 13.7-6.5Z";

export function AppleLogo({
  size = 16,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={(size * 120) / 100}
      viewBox="0 0 100 120"
      className={className}
    >
      <path d={APPLE_PATH} fill="currentColor" />
    </svg>
  );
}

/** BlocBot: a robot head made of code blocks, on green. */
export function BlocBotIcon({ size = 56 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 64 64">
      <defs>
        <linearGradient id="bb-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5fc08a" />
          <stop offset="1" stopColor="#23744a" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="14" fill="url(#bb-bg)" />
      <rect
        x="2.5"
        y="2.5"
        width="59"
        height="59"
        rx="13.5"
        fill="none"
        stroke="#fff"
        strokeOpacity=".25"
      />
      <path d="M32 11v6" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="10" r="3.2" fill="#ffd166" />
      <rect x="14" y="18" width="36" height="26" rx="7" fill="#fff" />
      <circle cx="24.5" cy="30" r="4" fill="#23744a" />
      <circle cx="39.5" cy="30" r="4" fill="#23744a" />
      <path
        d="M26 38h12"
        stroke="#23744a"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* A code block with its notch, under the head. */}
      <path
        d="M14 48h10l2 2h12l2-2h10v6a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3z"
        fill="#ffd166"
      />
    </svg>
  );
}

export function FolderIcon({ size = 56 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 64 64">
      <path
        d="M6 16a4 4 0 0 1 4-4h14l5 5h25a4 4 0 0 1 4 4v4H6z"
        fill="#3d8fd6"
      />
      <rect x="6" y="21" width="52" height="33" rx="4" fill="#6bb6f0" />
      <rect x="6" y="21" width="52" height="4" rx="2" fill="#8fcaf6" />
    </svg>
  );
}

export function NotesIcon({ size = 56 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 64 64">
      <rect x="6" y="6" width="52" height="52" rx="12" fill="#fbfaf5" />
      <path
        d="M6 18V18a12 12 0 0 1 12-12h28a12 12 0 0 1 12 12z"
        fill="#f5c84c"
      />
      {[28, 36, 44].map((y) => (
        <path
          key={y}
          d={`M14 ${y}h36`}
          stroke="#d6d3c9"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

export function TrashIcon({ size = 56 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 64 64">
      <path
        d="M14 16h36l-3.5 40a4 4 0 0 1-4 3.6h-21a4 4 0 0 1-4-3.6z"
        fill="#d9dde3"
        fillOpacity=".85"
      />
      <path
        d="M14 16h36l-3.5 40a4 4 0 0 1-4 3.6h-21a4 4 0 0 1-4-3.6z"
        fill="none"
        stroke="#fff"
        strokeOpacity=".7"
      />
      {[24, 32, 40].map((x) => (
        <path key={x} d={`M${x} 22v30`} stroke="#aab1bb" strokeWidth="1.6" />
      ))}
      <rect x="11" y="11" width="42" height="6" rx="3" fill="#eef0f3" />
    </svg>
  );
}

export function TextFileIcon({ size = 56 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 64 64">
      <path
        d="M14 4h26l12 12v42a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"
        fill="#fff"
      />
      <path d="M40 4v9a3 3 0 0 0 3 3h9" fill="#e4e7ec" />
      {[26, 33, 40, 47].map((y) => (
        <path
          key={y}
          d={`M18 ${y}h${y === 47 ? 16 : 28}`}
          stroke="#b8bec8"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

export function WifiIcon() {
  return (
    <svg aria-hidden="true" width="17" height="13" viewBox="0 0 17 13">
      <path d="M8.5 12.2 6 9.5a3.6 3.6 0 0 1 5 0z" fill="currentColor" />
      <path
        d="M3.6 7.1a7 7 0 0 1 9.8 0M1 4.4a10.7 10.7 0 0 1 15 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BatteryIcon() {
  return (
    <svg aria-hidden="true" width="26" height="13" viewBox="0 0 26 13">
      <rect
        x=".75"
        y=".75"
        width="21.5"
        height="11.5"
        rx="3.2"
        fill="none"
        stroke="currentColor"
        strokeOpacity=".55"
        strokeWidth="1.2"
      />
      <rect
        x="2.5"
        y="2.5"
        width="15"
        height="8"
        rx="1.6"
        fill="currentColor"
      />
      <path
        d="M23.8 4.6v3.8a1.9 1.9 0 0 0 0-3.8z"
        fill="currentColor"
        fillOpacity=".55"
      />
    </svg>
  );
}
