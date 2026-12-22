"use client";

import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

interface CurtainLiftProps {
  children: React.ReactNode;
  className?: string;
  curtainColor?: string;
  delay?: number;
}

export const CurtainLift: React.FC<CurtainLiftProps> = ({
  children,
  className,
  curtainColor = "#1a1c26",
  delay = 0,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      const id = window.requestAnimationFrame(() => setRevealed(true));
      return () => window.cancelAnimationFrame(id);
    }

    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setTimeout(() => setRevealed(true), delay);
          io.disconnect();
        }
      },
      { threshold: 0.16 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [delay]);

  return (
    <div ref={ref} className={cn("relative overflow-hidden", className)}>
      <div
        className="h-full w-full will-change-transform"
        style={{
          transform: revealed ? "scale(1)" : "scale(1.09)",
          transition: "transform 950ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {children}
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 origin-top will-change-transform"
        style={{
          background: curtainColor,
          transform: revealed ? "scaleY(0)" : "scaleY(1)",
          transition: "transform 820ms cubic-bezier(0.77, 0, 0.175, 1)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 origin-top will-change-transform"
        style={{
          background: "#fc8019",
          transform: revealed ? "scaleY(0)" : "scaleY(1)",
          transition: "transform 680ms cubic-bezier(0.77, 0, 0.175, 1) 70ms",
        }}
      />
    </div>
  );
};
