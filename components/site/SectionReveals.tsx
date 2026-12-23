"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const REVEAL_SELECTOR = [
  ".split > div",
  "#clinic .wrap > div",
  ".sp-service-row",
  ".sp-band-grid > div",
  ".sp-team-row",
  ".sp-closing-inner",
  ".sp-fees-section .wrap",
].join(", ");

export function SectionReveals() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches || !("IntersectionObserver" in window)) {
      return;
    }

    const targets = Array.from(
      document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)
    );
    if (targets.length === 0) return;

    const fold = window.innerHeight * 0.94;
    const toObserve: HTMLElement[] = [];

    for (const el of targets) {
      if (el.classList.contains("in")) continue;
      const rect = el.getBoundingClientRect();
      // Leave anything already on screen immediately visible to avoid flicker or LCP delay.
      if (rect.top < fold) {
        el.classList.add("in");
        continue;
      }
      el.classList.add("reveal");
      toObserve.push(el);
    }

    if (toObserve.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.05 }
    );

    for (const el of toObserve) {
      observer.observe(el);
    }

    const handleReducedChange = () => {
      if (reduced.matches) {
        for (const el of toObserve) {
          el.classList.add("in");
        }
        observer.disconnect();
      }
    };
    reduced.addEventListener("change", handleReducedChange);

    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", handleReducedChange);
    };
  }, [pathname]);

  return null;
}
