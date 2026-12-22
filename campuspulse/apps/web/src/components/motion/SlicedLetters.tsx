"use client";

import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

interface SlicedLettersProps {
  text: string;
  as?: "h1" | "h2" | "h3" | "span";
  className?: string;
  trigger?: "mount" | "scroll";
  delay?: number;
}

const SLICES = [
  { clip: "inset(0% 0% 66% 0%)", offset: "-0.38em", delay: 0 },
  { clip: "inset(33% 0% 33% 0%)", offset: "0.34em", delay: 75 },
  { clip: "inset(66% 0% 0% 0%)", offset: "-0.26em", delay: 145 },
];

export const SlicedLetters: React.FC<SlicedLettersProps> = ({
  text,
  as = "h2",
  className,
  trigger = "scroll",
  delay = 0,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(trigger === "mount" ? false : false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      const id = window.requestAnimationFrame(() => setShown(true));
      return () => window.cancelAnimationFrame(id);
    }

    if (trigger === "mount") {
      const id = setTimeout(() => setShown(true), Math.max(40, delay));
      return () => clearTimeout(id);
    }

    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setTimeout(() => setShown(true), delay);
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [trigger, delay]);

  const Tag = as;

  return (
    <div ref={ref} className="relative inline-block overflow-hidden align-top">
      <Tag className={cn("relative m-0", className)}>
        <span className="sr-only">{text}</span>
        <span aria-hidden="true" className="invisible block select-none">
          {text}
        </span>
        {SLICES.map((slice, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 block will-change-transform"
            style={{
              clipPath: slice.clip,
              transform: shown ? "translate3d(0, 0, 0)" : `translate3d(${slice.offset}, 0, 0)`,
              opacity: shown ? 1 : 0,
              transition: `transform 680ms cubic-bezier(0.22, 1, 0.36, 1) ${slice.delay}ms, opacity 420ms ease-out ${slice.delay}ms`,
            }}
          >
            {text}
          </span>
        ))}
      </Tag>
    </div>
  );
};
