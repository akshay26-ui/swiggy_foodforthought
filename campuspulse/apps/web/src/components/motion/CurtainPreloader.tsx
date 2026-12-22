"use client";

import React, { useEffect, useState } from "react";
import { SlicedLetters } from "./SlicedLetters";

const PANELS = [0, 1, 2, 3, 4];

export const CurtainPreloader: React.FC = () => {
  const [progress, setProgress] = useState(0);
  const [lifting, setLifting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      const id = window.requestAnimationFrame(() => setDone(true));
      return () => window.cancelAnimationFrame(id);
    }

    document.documentElement.style.overflow = "hidden";
    const start = performance.now();
    const duration = 980;
    let raf = 0;
    let liftTimer: ReturnType<typeof setTimeout> | null = null;
    let doneTimer: ReturnType<typeof setTimeout> | null = null;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setProgress(Math.round(eased * 100));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        liftTimer = setTimeout(() => {
          setLifting(true);
          (window as typeof window & { __cpPreloaderDone?: boolean }).__cpPreloaderDone = true;
          window.dispatchEvent(new CustomEvent("campuspulse:preloader-done"));
        }, 140);
        doneTimer = setTimeout(() => {
          setDone(true);
          document.documentElement.style.overflow = "";
        }, 980);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (liftTimer) clearTimeout(liftTimer);
      if (doneTimer) clearTimeout(doneTimer);
      document.documentElement.style.overflow = "";
    };
  }, []);

  if (done) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[100] pointer-events-none select-none"
    >
      {/* 5 staggered vertical curtain panels */}
      <div className="absolute inset-0 grid grid-cols-5">
        {PANELS.map((i) => (
          <div
            key={i}
            className="h-full w-full bg-[#0d0e13]"
            style={{
              transform: lifting ? "translate3d(0, -102%, 0)" : "translate3d(0, 0, 0)",
              transition: `transform 720ms cubic-bezier(0.77, 0, 0.175, 1) ${i * 55}ms`,
            }}
          />
        ))}
      </div>

      {/* Centered brand emblem + SlicedLetters + progress filament */}
      <div
        className="absolute inset-0 flex flex-col items-center justify-center px-6 text-white"
        style={{
          opacity: lifting ? 0 : 1,
          transform: lifting ? "translate3d(0, -28px, 0)" : "translate3d(0, 0, 0)",
          transition: "opacity 280ms ease-out, transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-[#fc8019]/40 bg-[#fc8019]/10">
          <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
            <circle cx="16" cy="16" r="10" stroke="#fc8019" strokeWidth="2" strokeOpacity="0.4" />
            <circle cx="16" cy="16" r="5.5" stroke="#fc8019" strokeWidth="2.4" />
            <circle cx="16" cy="16" r="2.3" fill="#f3c334" />
            <path d="M16 4V8.5" stroke="#fc8019" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>

        <SlicedLetters
          text="CampusPulse"
          as="span"
          trigger="mount"
          delay={60}
          className="font-serif-accent text-5xl italic tracking-tight text-white sm:text-6xl md:text-7xl"
        />

        <div className="mt-8 w-56 sm:w-64">
          <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full w-full origin-left bg-[#fc8019]"
              style={{
                transform: `scaleX(${progress / 100})`,
              }}
            />
          </div>
          <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.2em] text-white/55">
            <span>Preparing menu</span>
            <span className="tabular text-[#f3c334]">{String(progress).padStart(3, "0")}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
