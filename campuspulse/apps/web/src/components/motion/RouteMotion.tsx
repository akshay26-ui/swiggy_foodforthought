"use client";

import React, { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useAuth } from '@/components/providers/AuthProvider';

export const RouteMotion: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const { isLoading: loading } = useAuth();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (loading) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !ref.current) return;

    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({ duration: 0.95, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const container = ref.current;
    const ctx = gsap.context(() => {
      const heading = container.querySelector("h1");
      if (heading) {
        gsap.fromTo(
          heading,
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.65, ease: "power3.out", clearProps: "transform,opacity" }
        );
      }

      const panels = gsap.utils.toArray<HTMLElement>(".panel", container);
      panels.forEach((el, idx) => {
        const fromX = idx % 2 === 0 ? -36 : 36;
        gsap.fromTo(
          el,
          { x: fromX, opacity: 0 },
          {
            x: 0,
            opacity: 1,
            duration: 0.68,
            delay: Math.min(idx, 3) * 0.06,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: el,
              start: "top 94%",
              once: true,
            },
          }
        );
      });

      const imgs = gsap.utils.toArray<HTMLElement>('img:not([alt^="Pickup QR"])', container);
      imgs.forEach((img, idx) => {
        gsap.fromTo(
          img,
          { scale: 1.14, y: -14 },
          {
            scale: 1,
            y: 0,
            duration: 0.95,
            delay: Math.min(idx, 4) * 0.06,
            ease: "power3.out",
            overwrite: "auto",
            onComplete: () => {
              gsap.fromTo(
                img,
                { scale: 1, y: 0 },
                {
                  scale: 1.08,
                  y: 12,
                  ease: "none",
                  scrollTrigger: {
                    trigger: img,
                    start: "top bottom",
                    end: "bottom top",
                    scrub: 0.4,
                  },
                }
              );
            },
          }
        );
      });
    }, container);

    const onLift = () => ScrollTrigger.refresh();
    window.addEventListener("campuspulse:preloader-done", onLift);

    return () => {
      window.removeEventListener("campuspulse:preloader-done", onLift);
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [pathname, loading]);

  return (
    <div key={pathname} ref={ref} className="overflow-x-clip">
      {children}
    </div>
  );
};
