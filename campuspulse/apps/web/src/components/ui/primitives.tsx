"use client";

import React from "react";
import { cn } from "@/lib/cn";

export const BrandMark: React.FC<{ className?: string; size?: number }> = ({ className, size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    className={cn("shrink-0", className)}
  >
    <circle cx="16" cy="16" r="13" fill="#fc8019" fillOpacity="0.12" />
    <circle cx="16" cy="16" r="9.5" stroke="#fc8019" strokeWidth="1.9" strokeOpacity="0.45" />
    <circle cx="16" cy="16" r="5.5" stroke="#fc8019" strokeWidth="2.2" />
    <circle cx="16" cy="16" r="2.2" fill="#f3c334" />
    <path d="M16 3.5V8" stroke="#fc8019" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const SimulatedBadge: React.FC<{ label?: string; className?: string }> = ({
  label = "Simulated",
  className,
}) => (
  <span
    className={cn(
      "inline-flex items-center gap-1.5 rounded-full border border-[#e6e6e1] bg-[#fafaf8] px-2.5 py-0.5 text-[11px] font-medium text-[#5d6070] dark:border-[#2e303e] dark:bg-[#20222c] dark:text-[#9a9da8]",
      className
    )}
  >
    <span className="h-1.5 w-1.5 rounded-full bg-[#fc8019]" aria-hidden="true" />
    {label}
  </span>
);

export const DietaryDot: React.FC<{ type: "veg" | "non-veg" | "jain"; label?: boolean }> = ({
  type,
  label = false,
}) => {
  const color = type === "non-veg" ? "#c62828" : type === "jain" ? "#b45309" : "#1b7f4b";
  const text = type === "non-veg" ? "Non-Veg" : type === "jain" ? "Jain" : "Veg";
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5d6070] dark:text-[#9a9da8]">
      <span
        className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-[2px] border"
        style={{ borderColor: color }}
        aria-label={text}
      >
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
      </span>
      {label ? <span>{text}</span> : null}
    </span>
  );
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "instamart";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = "primary",
  size = "md",
  loading = false,
  className,
  disabled,
  children,
  ...rest
}) => {
  const variants = {
    primary:
      "bg-[#fc8019] text-white border border-[#fc8019] hover:bg-[#e56d0c] hover:border-[#e56d0c]",
    secondary:
      "bg-white text-[#1e202d] border border-[#d6d6d2] hover:border-[#1e202d] hover:bg-[#f6f6f4] dark:bg-[#181920] dark:text-[#ededf0] dark:border-[#343644] dark:hover:border-[#606376]",
    ghost:
      "bg-transparent text-[#1e202d] border border-transparent hover:bg-[#f2f2ef] dark:text-[#ededf0] dark:hover:bg-[#24262f]",
    danger:
      "bg-[#c62828] text-white border border-[#c62828] hover:bg-[#a61f1f]",
    instamart:
      "bg-[#0d7a5f] text-white border border-[#0d7a5f] hover:bg-[#09614b]",
  };
  const sizes = {
    sm: "h-9 px-3.5 text-xs",
    md: "h-10 px-4 text-sm",
    lg: "h-11 px-6 text-sm",
  };

  return (
    <button
      disabled={disabled || loading}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-[10px] font-semibold transition-colors transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        sizes[size],
        className
      )}
      {...rest}
    >
      {loading ? (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
};

export const StatusChip: React.FC<{ status: string; className?: string }> = ({ status, className }) => {
  const key = status.toLowerCase();
  const palette: Record<string, string> = {
    draft: 'bg-[#f2f2ef] text-[#52525b] dark:bg-[#272832] dark:text-[#a1a1aa]',
    open: 'bg-[#fff2e6] text-[#9a4800] dark:bg-[#33200e] dark:text-[#fdba74]',
    negotiating: 'bg-[#fff7dc] text-[#7a5200] dark:bg-[#2e2409] dark:text-[#f3c334]',
    locking: 'bg-[#fff2e6] text-[#9a4800] dark:bg-[#33200e] dark:text-[#fdba74]',
    threshold_reached: 'bg-[#fff7dc] text-[#7a5200] dark:bg-[#2e2409] dark:text-[#f3c334]',
    unlocked: 'bg-[#fff7dc] text-[#7a5200] dark:bg-[#2e2409] dark:text-[#f3c334]',
    order_placed: 'bg-[#1e202d] text-white dark:bg-[#fc8019] dark:text-white',
    ordered: 'bg-[#1e202d] text-white dark:bg-[#fc8019] dark:text-white',
    placed: 'bg-[#1e202d] text-white dark:bg-[#fc8019] dark:text-white',
    in_transit: 'bg-[#e6f0ff] text-[#1e40af] dark:bg-[#172554] dark:text-[#93c5fd]',
    received: 'bg-[#e6f6f1] text-[#065f46] dark:bg-[#0e2a22] dark:text-[#6ee7b7]',
    delivered: 'bg-[#e6f6f1] text-[#065f46] dark:bg-[#0e2a22] dark:text-[#6ee7b7]',
    distributing: 'bg-[#0d7a5f] text-white',
    collecting: 'bg-[#0d7a5f] text-white',
    completed: 'bg-[#eaf7f0] text-[#14532d] dark:bg-[#0f291c] dark:text-[#86efac]',
    closed: 'bg-[#eaf7f0] text-[#14532d] dark:bg-[#0f291c] dark:text-[#86efac]',
    closed_below_threshold: 'bg-[#feeeee] text-[#8e1b1b] dark:bg-[#2d1313] dark:text-[#fca5a5]',
    expired: 'bg-[#feeeee] text-[#8e1b1b] dark:bg-[#2d1313] dark:text-[#fca5a5]',
    registered: 'bg-[#f2f2ef] text-[#52525b] dark:bg-[#272832] dark:text-[#a1a1aa]',
    selected: 'bg-[#fff2e6] text-[#9a4800] dark:bg-[#33200e] dark:text-[#fdba74]',
    paid: 'bg-[#e6f6f1] text-[#065f46] dark:bg-[#0e2a22] dark:text-[#6ee7b7]',
    locked: 'bg-[#eaf7f0] text-[#14532d] dark:bg-[#0f291c] dark:text-[#86efac]',
    collected: 'bg-[#e6f6f1] text-[#065f46] dark:bg-[#0e2a22] dark:text-[#6ee7b7]',
    refunded: 'bg-[#fff6e0] text-[#7a5200] dark:bg-[#2a2210] dark:text-[#f3c334]',
    waitlisted: 'bg-[#fff6e0] text-[#7a5200] dark:bg-[#2a2210] dark:text-[#f3c334]',
    cancelled: 'bg-[#feeeee] text-[#8e1b1b] dark:bg-[#2d1313] dark:text-[#fca5a5]',
    accepted: 'bg-[#eaf7f0] text-[#14532d] dark:bg-[#0f291c] dark:text-[#86efac]',
    rejected: 'bg-[#feeeee] text-[#8e1b1b] dark:bg-[#2d1313] dark:text-[#fca5a5]',
    pending: 'bg-[#fff6e0] text-[#7a5200] dark:bg-[#2a2210] dark:text-[#f3c334]',
    eligible: 'bg-[#eaf7f0] text-[#14532d] dark:bg-[#0f291c] dark:text-[#86efac]',
    ineligible: 'bg-[#feeeee] text-[#8e1b1b] dark:bg-[#2d1313] dark:text-[#fca5a5]',
    claimed: 'bg-[#e6f6f1] text-[#065f46] dark:bg-[#0e2a22] dark:text-[#6ee7b7]',
    disposed: 'bg-[#f2f2ef] text-[#52525b] dark:bg-[#272832] dark:text-[#a1a1aa]',
    active: 'bg-[#eaf7f0] text-[#14532d] dark:bg-[#0f291c] dark:text-[#86efac]',
    used: 'bg-[#f2f2ef] text-[#52525b] dark:bg-[#272832] dark:text-[#a1a1aa]',
    revoked: 'bg-[#feeeee] text-[#8e1b1b] dark:bg-[#2d1313] dark:text-[#fca5a5]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize',
        palette[key] ?? 'bg-[#f2f2ef] text-[#1e202d] dark:bg-[#272832] dark:text-[#ededf0]',
        className,
      )}
    >
      {status.toLowerCase().replaceAll('_', ' ')}
    </span>
  );
};

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn("animate-pulse rounded-[12px] bg-[#ecece8] dark:bg-[#23252f]", className)} aria-hidden="true" />
);
