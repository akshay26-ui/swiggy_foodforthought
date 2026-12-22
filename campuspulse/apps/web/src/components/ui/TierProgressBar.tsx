"use client";

import React from "react";
import { cn } from "@/lib/cn";

interface TierProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  valueLabel?: string;
  className?: string;
}

export const TierProgressBar: React.FC<TierProgressBarProps> = ({
  value,
  max = 150,
  label,
  valueLabel,
  className,
}) => {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className={cn("w-full", className)}>
      {label || valueLabel ? (
        <div className="mb-2 flex items-center justify-between text-xs font-medium text-[#5c5f6e] dark:text-[#9c9fa9]">
          <span>{label}</span>
          {valueLabel ? <span className="tabular font-semibold text-[#282c3f] dark:text-[#f1f1f4]">{valueLabel}</span> : null}
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label || "Group order progress"}
        className="relative h-2 w-full overflow-hidden rounded-full bg-[#eeeeef] dark:bg-[#2a2b34]"
      >
        <div
          className="h-full w-full rounded-full bg-[#fc8019] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
          style={{ transform: `translateX(-${100 - pct}%)` }}
        />
      </div>
    </div>
  );
};
