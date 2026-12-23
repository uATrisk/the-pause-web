"use client";

import { useEffect, useRef, useState } from "react";

type WritingState = "waiting" | "playing" | "done";

// Plays once per browser visit (persists across client-side navigations back to Home).
let hasPlayedWriting = false;

const WRITING_DURATION_MS = 2240;

export function FeelHeardWriting() {
  const [state, setState] = useState<WritingState>(() =>
    hasPlayedWriting ? "done" : "waiting"
  );
  const probeRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const hero = document.querySelector<HTMLElement>(".wall");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    if (hasPlayedWriting || reduced.matches) {
      hasPlayedWriting = true;
      hero?.setAttribute("data-hero-stage", "done");
      const raf = requestAnimationFrame(() => setState("done"));
      return () => cancelAnimationFrame(raf);
    }

    hero?.setAttribute("data-hero-stage", "writing");

    let cancelled = false;
    let finishTimer: ReturnType<typeof setTimeout> | undefined;
    let startFrame = 0;

    async function waitAndPlay() {
      const img = probeRef.current;
      const imageReady = img
        ? img.complete
          ? typeof img.decode === "function"
            ? img.decode().catch(() => {})
            : Promise.resolve()
          : new Promise<void>((resolve) => {
              img.addEventListener("load", () => resolve(), { once: true });
              img.addEventListener("error", () => resolve(), { once: true });
            })
        : Promise.resolve();

      await Promise.all([
        document.fonts?.ready ?? Promise.resolve(),
        imageReady,
      ]);

      if (cancelled) return;
      if (reduced.matches) {
        hasPlayedWriting = true;
        hero?.setAttribute("data-hero-stage", "done");
        setState("done");
        return;
      }

      hasPlayedWriting = true;
      startFrame = requestAnimationFrame(() => {
        if (cancelled) return;
        setState("playing");
        finishTimer = setTimeout(() => {
          if (cancelled) return;
          hero?.setAttribute("data-hero-stage", "settled");
          setState("done");
        }, WRITING_DURATION_MS);
      });
    }

    void waitAndPlay();

    const onReducedChange = () => {
      if (reduced.matches) {
        if (finishTimer) clearTimeout(finishTimer);
        cancelAnimationFrame(startFrame);
        hasPlayedWriting = true;
        hero?.setAttribute("data-hero-stage", "done");
        setState("done");
      }
    };
    reduced.addEventListener("change", onReducedChange);

    return () => {
      cancelled = true;
      if (finishTimer) clearTimeout(finishTimer);
      cancelAnimationFrame(startFrame);
      reduced.removeEventListener("change", onReducedChange);
    };
  }, []);

  return (
    <span className="writing" data-writing={state}>
      <span className="sr-only"> feel heard.</span>
      <span className="writing-stage" aria-hidden="true">
        {/* Base image kept for layout sizing, image readiness decoding, no-JS, and finished resting state */}
        <img
          ref={probeRef}
          className="heard-img heard-final"
          src="/home/heard-brush.webp"
          width={1350}
          height={450}
          alt=""
          decoding="sync"
          fetchPriority="high"
        />
        {state !== "done" && (
          <>
            <span className="heard-window heard-w-feel">
              <span className="heard-curtain heard-c-feel">
                <span className="heard-counter heard-k-feel">
                  <img
                    className="heard-img"
                    src="/home/heard-brush.webp"
                    width={1350}
                    height={450}
                    alt=""
                  />
                </span>
              </span>
            </span>
            <span className="heard-window heard-w-heard">
              <span className="heard-curtain heard-c-heard">
                <span className="heard-counter heard-k-heard">
                  <img
                    className="heard-img"
                    src="/home/heard-brush.webp"
                    width={1350}
                    height={450}
                    alt=""
                  />
                </span>
              </span>
            </span>
            <span className="heard-window heard-w-dot">
              <img
                className="heard-img heard-c-dot"
                src="/home/heard-brush.webp"
                width={1350}
                height={450}
                alt=""
              />
            </span>
            <span className="heard-window heard-w-line">
              <span className="heard-curtain heard-c-line">
                <span className="heard-counter heard-k-line">
                  <img
                    className="heard-img"
                    src="/home/heard-brush.webp"
                    width={1350}
                    height={450}
                    alt=""
                  />
                </span>
              </span>
            </span>
          </>
        )}
      </span>
    </span>
  );
}
