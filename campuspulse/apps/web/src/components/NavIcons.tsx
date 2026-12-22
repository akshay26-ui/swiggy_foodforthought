import type { NavIconName } from './nav-config';

interface IconProps {
  size?: number;
  filled?: boolean;
}

export function NavIcon({
  name,
  size = 20,
  filled = false,
}: IconProps & { name: NavIconName }) {
  const strokeWidth = filled ? 1.5 : 1.75;
  const fill = filled ? 'currentColor' : 'none';

  switch (name) {
    case 'events':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="3"
            y="5"
            width="18"
            height="16"
            rx="3"
            fill={fill}
            stroke="currentColor"
            strokeWidth={strokeWidth}
          />
          <path
            d="M8 3v4M16 3v4M3 10h18"
            stroke={
              filled ? 'var(--cp-icon-cutout, currentColor)' : 'currentColor'
            }
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
          {!filled && (
            <path
              d="M8 3v4M16 3v4"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          )}
          {filled && (
            <>
              <path
                d="M8 3v2M16 3v2"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <rect
                x="6"
                y="13"
                width="4"
                height="4"
                rx="1"
                fill="var(--cp-icon-cutout, currentColor)"
              />
            </>
          )}
        </svg>
      );
    case 'create':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="9"
            fill={fill}
            stroke="currentColor"
            strokeWidth={strokeWidth}
          />
          <path
            d="M12 8v8M8 12h8"
            stroke={
              filled ? 'var(--cp-icon-cutout, currentColor)' : 'currentColor'
            }
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'manifest':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="5"
            y="4"
            width="14"
            height="17"
            rx="2.5"
            fill={fill}
            stroke="currentColor"
            strokeWidth={strokeWidth}
          />
          <path
            d="M9 3h6v3H9V3Z"
            fill={filled ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <path
            d="M9 11h6M9 15h4"
            stroke={
              filled ? 'var(--cp-icon-cutout, currentColor)' : 'currentColor'
            }
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'scan':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          {filled ? (
            <rect
              x="3"
              y="3"
              width="18"
              height="18"
              rx="4"
              fill="currentColor"
            />
          ) : (
            <path
              d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          )}
          <rect
            x="7"
            y="7"
            width="4"
            height="4"
            rx="0.75"
            fill={
              filled ? 'var(--cp-icon-cutout, currentColor)' : 'currentColor'
            }
          />
          <rect
            x="13"
            y="7"
            width="4"
            height="4"
            rx="0.75"
            fill={
              filled ? 'var(--cp-icon-cutout, currentColor)' : 'currentColor'
            }
          />
          <rect
            x="7"
            y="13"
            width="4"
            height="4"
            rx="0.75"
            fill={
              filled ? 'var(--cp-icon-cutout, currentColor)' : 'currentColor'
            }
          />
          <rect
            x="13"
            y="13"
            width="4"
            height="4"
            rx="0.75"
            fill={
              filled ? 'var(--cp-icon-cutout, currentColor)' : 'currentColor'
            }
          />
        </svg>
      );
    case 'rescue':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 20.5s-7-4.5-7-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7 3.3c0 5.7-7 10.2-7 10.2Z"
            fill={fill}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'pantry':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 9 12 4l8 5v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9Z"
            fill={fill}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <path
            d="M4 9.5h16M12 9.5V20"
            stroke={
              filled ? 'var(--cp-icon-cutout, currentColor)' : 'currentColor'
            }
            strokeWidth={strokeWidth}
          />
        </svg>
      );
    case 'vendor':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 10h16v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8ZM3 10l2-5h14l2 5"
            fill={fill}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <rect
            x="9.5"
            y="14"
            width="5"
            height="6"
            rx="0.5"
            fill={filled ? 'var(--cp-icon-cutout, currentColor)' : 'none'}
            stroke={
              filled ? 'var(--cp-icon-cutout, currentColor)' : 'currentColor'
            }
            strokeWidth="1.5"
          />
        </svg>
      );
    case 'admin':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 3 5 6v5.5c0 4.6 3 8.4 7 9.5 4-1.1 7-4.9 7-9.5V6l-7-3Z"
            fill={fill}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <path
            d="m9.5 12.2 1.8 1.8 3.5-3.8"
            stroke={
              filled ? 'var(--cp-icon-cutout, currentColor)' : 'currentColor'
            }
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function SunIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12 2.5v2.5M12 19v2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M2.5 12H5M19 12h2.5M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MoonIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M20 14.5A8 8 0 0 1 9.5 4a8.2 8.2 0 1 0 10.5 10.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CloseIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6 6l12 12M18 6 6 18"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
