"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useBackButton } from "@/components/phone/useBackButton";
import {
  createNatureSound,
  type NatureSoundController,
} from "@/lib/site/sound";

const SCENE_COLORS = ["#c5d9e8", "#e6c6c6", "#cee0c9"] as const;
const SCENE_ITEMS = [
  { label: "Meadow", src: "/home/meadow.webp" },
  { label: "Shore", src: "/home/shore.webp" },
  { label: "Forest", src: "/home/pines.webp" },
] as const;

const REST_PHRASES = [
  "Notice three things around you.",
  "What can you hear right now?",
  "What would you say to yourself if you were being a little kinder?",
  "Is there something you can allow yourself not to solve right now?",
  "Notice where your body is supported.",
  "That was your minute. Take it with you.",
] as const;

const REST_OPENING = "The world can wait a minute.";
const OPENING_SECONDS = 5;

type IdleCallbackWindow = Window & {
  requestIdleCallback?: (
    callback: () => void,
    options?: { timeout?: number }
  ) => number;
  cancelIdleCallback?: (handle: number) => void;
  navigator: Navigator & {
    connection?: { saveData?: boolean };
  };
};

interface HomeExperienceProps {
  children: React.ReactNode;
}

export function HomeExperience({ children }: HomeExperienceProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const restRef = useRef<HTMLElement | null>(null);
  const progressRef = useRef<SVGCircleElement | null>(null);
  const finishRef = useRef<HTMLButtonElement | null>(null);

  const [scenesLoaded, setScenesLoaded] = useState(false);
  const [selectedScene, setSelectedScene] = useState(0);
  const [soundOn, setSoundOn] = useState(false);
  const [soundLabel, setSoundLabel] = useState("Sound off");
  const [isResting, setIsResting] = useState(false);
  const [timerText, setTimerText] = useState("1:00");
  const [phrase, setPhrase] = useState<string>(REST_OPENING);
  const [finishLabel, setFinishLabel] = useState("End early");

  const natureRef = useRef<NatureSoundController | null>(null);
  const prefetchedRef = useRef(false);
  const restingRef = useRef(false);
  const selectedSceneRef = useRef(0);
  const previousScrollRef = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const untilRef = useRef(0);
  const flyRef = useRef<(() => void) | null>(null);

  /** The strips around the page on a phone. Null gives them the colour of the page again. */
  const setThemeColor = useCallback((color: string | null) => {
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
      meta.dataset.page ??= meta.content;
      meta.content = color ?? meta.dataset.page;
    });
    document.body.style.backgroundColor = color ?? ""; // Newer Safari reads only this.
  }, []);

  const prefetchFirstLandscape = useCallback(() => {
    if (prefetchedRef.current || typeof window === "undefined") return;
    prefetchedRef.current = true;
    const isNarrow = window.matchMedia("(max-width: 600px)").matches;
    const src = isNarrow ? "/home/meadow-vertical.webp" : "/home/meadow.webp";
    const img = new Image();
    img.decoding = "async";
    img.src = src;
  }, []);

  const silence = useCallback(() => {
    natureRef.current?.silence();
    setSoundOn(false);
    setSoundLabel("Sound off");
  }, []);

  const getPageParts = useCallback(() => {
    return [
      document.querySelector<HTMLElement>(".wall"),
      document.querySelector<HTMLElement>("#support"),
      document.querySelector<HTMLElement>("#clinic"),
      document.querySelector<HTMLElement>("#faq"),
      document.querySelector<HTMLElement>("footer"),
    ].filter((node): node is HTMLElement => node !== null);
  }, []);

  const endRest = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    restingRef.current = false;
    setIsResting(false);
    document.body.classList.remove("still");
    silence();
    setThemeColor(null);
    window.scrollTo({ top: previousScrollRef.current, behavior: "instant" });
    getPageParts().forEach((section) => {
      section.inert = false;
    });
    const quietBtn = document.querySelector<HTMLButtonElement>("#quiet");
    quietBtn?.focus({ preventScroll: true });
    flyRef.current?.();
  }, [getPageParts, setThemeColor, silence]);

  const tick = useCallback(() => {
    const seconds = Math.max(
      0,
      Math.ceil((untilRef.current - Date.now()) / 1000)
    );
    setTimerText(
      seconds === 60 ? "1:00" : `0:${String(seconds).padStart(2, "0")}`
    );
    if (progressRef.current) {
      progressRef.current.style.strokeDashoffset = String(1 - seconds / 60);
    }
    const phase = Math.floor((60 - seconds) / 12);
    setPhrase(
      60 - seconds < OPENING_SECONDS
        ? REST_OPENING
        : REST_PHRASES[Math.min(phase, REST_PHRASES.length - 1)]
    );
    if (seconds === 0) {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      setFinishLabel("Back to The Pause");
    }
  }, []);

  const startRest = useCallback(() => {
    setScenesLoaded(true);
    previousScrollRef.current = window.scrollY;
    getPageParts().forEach((section) => {
      section.inert = true;
    });
    document.body.classList.add("still");
    restingRef.current = true;
    setIsResting(true);
    setFinishLabel("End early");
    untilRef.current = Date.now() + 60_000;
    tick();
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
    }
    intervalRef.current = setInterval(tick, 250);
    setThemeColor(SCENE_COLORS[selectedSceneRef.current] ?? "#c5d9e8");
    requestAnimationFrame(() => {
      finishRef.current?.focus({ preventScroll: true });
      flyRef.current?.();
    });
  }, [getPageParts, setThemeColor, tick]);

  const handleToggleSound = useCallback(async () => {
    try {
      const controller = natureRef.current;
      if (!controller) return;
      const active = await controller.toggle();
      setSoundOn(active);
      setSoundLabel(active ? "Sound on" : "Sound off");
    } catch {
      natureRef.current?.silence();
      setSoundOn(false);
      setSoundLabel("Audio unavailable");
    }
  }, []);

  const handleSwitchScene = useCallback(
    (index: number) => {
      if (selectedSceneRef.current === index) return;
      selectedSceneRef.current = index;
      setSelectedScene(index);
      natureRef.current?.change(index);
      setThemeColor(SCENE_COLORS[index] ?? "#c5d9e8");
    },
    [setThemeColor]
  );

  // Lifecycle: sound, quiet trigger, escape key, logo click, idle prefetch, scroll reveal, swifts canvas.
  useBackButton(isResting, endRest);

  useEffect(() => {
    const nature = createNatureSound();
    natureRef.current = nature;

    const quietBtn = document.querySelector<HTMLButtonElement>("#quiet");
    const logoLink = document.querySelector<HTMLAnchorElement>("header .logo");

    const onQuietClick = () => startRest();
    const onQuietPointerEnter = () => prefetchFirstLandscape();
    const onQuietFocus = () => prefetchFirstLandscape();
    const onLogoClick = () => {
      if (restingRef.current) {
        endRest();
      }
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && restingRef.current) {
        endRest();
      }
    };
    const onVisibilityChange = () => {
      if (document.hidden) silence();
    };
    const onPageHide = () => silence();

    quietBtn?.addEventListener("click", onQuietClick);
    quietBtn?.addEventListener("pointerenter", onQuietPointerEnter);
    quietBtn?.addEventListener("focus", onQuietFocus);
    logoLink?.addEventListener("click", onLogoClick);
    document.addEventListener("keydown", onEscape);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);

    // Prefetch for the first landscape only, once the page has everything of its own.
    const win = window as IdleCallbackWindow;
    let idleId: number | undefined;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    const prefetchWhenIdle = () => {
      if (win.navigator.connection?.saveData) return;
      if (typeof win.requestIdleCallback === "function") {
        idleId = win.requestIdleCallback(
          () => prefetchFirstLandscape(),
          { timeout: 4000 }
        );
      } else {
        fallbackTimer = setTimeout(() => prefetchFirstLandscape(), 2500);
      }
    };
    if (document.readyState === "complete") prefetchWhenIdle();
    else win.addEventListener("load", prefetchWhenIdle, { once: true });

    // Scroll reveals are handled uniformly across public pages by <SectionReveals />.

    // Three distant swifts. Wing beats break into long glides.
    const hero = heroRef.current;
    const sky = canvasRef.current;
    const ink = sky?.getContext("2d") ?? null;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let W = 0;
    let H = 0;
    let ratio = 1;
    let frame = 0;
    let hasSky = true;
    let last = 0;

    function drawSwift(
      x: number,
      y: number,
      s: number,
      angle: number,
      up: number
    ) {
      if (!ink) return;
      ink.save();
      ink.translate(x, y);
      ink.rotate(angle);
      ink.scale(s, s);
      const tip = up * 4.4 - 2;
      ink.beginPath();
      ink.moveTo(-10, tip);
      ink.quadraticCurveTo(-4, tip * 0.9, 0, 0);
      ink.quadraticCurveTo(4, tip * 0.87, 10, tip - 1);
      ink.quadraticCurveTo(4, tip * 0.32, 0.6, 1.3);
      ink.lineTo(-0.4, 2.3);
      ink.lineTo(-1, 1.2);
      ink.quadraticCurveTo(-5, tip * 0.43, -10, tip);
      ink.fill();
      ink.restore();
    }

    function paint(now: number) {
      if (
        !restingRef.current ||
        !hasSky ||
        reduced.matches ||
        (W <= 600 && H <= 710) ||
        !ink
      ) {
        return;
      }
      frame = requestAnimationFrame(paint);
      if (now - last < 38) return;
      last = now;
      ink.clearRect(0, 0, W, H);
      const t = now * 0.001;
      const small = W < 930;
      const unit = Math.min(W / 1350, H / 800);
      const x = W * (0.845 + 0.038 * Math.sin(t * 0.12));
      const y = H * (0.4 + 0.038 * Math.sin(0.23 * t));
      ink.fillStyle = "rgba(39,53,54,.7)";
      const scale = small ? 0.55 : Math.max(0.75, unit);
      for (let i = 0; i < 3; i++) {
        const flap =
          Math.sin(t * 14 + i * 3) *
          Math.pow(Math.max(0, Math.sin(0.88 * t + i * 2)), 3);
        const dx =
          scale * ([0, 44, 73][i] + Math.sin(0.51 * t + i * 2) * 8);
        const dy =
          scale * ([0, -33, -8][i] + Math.sin(0.91 * t + i * 2) * 6);
        drawSwift(
          (small ? W * (0.115 + 0.035 * Math.sin(0.25 * t)) : x) + dx,
          (small ? H * 0.159 : y) + dy,
          scale * [0.85, 1.15, 0.66][i],
          [-0.24, 0.23, 0.16][i] + Math.sin(t * 0.8 + i) * 0.15,
          flap - 0.36
        );
      }
    }

    function fly() {
      cancelAnimationFrame(frame);
      if (!ink) return;
      if (restingRef.current && hasSky && !reduced.matches) {
        frame = requestAnimationFrame(paint);
      } else {
        ink.clearRect(0, 0, W, H);
      }
    }

    flyRef.current = fly;

    function resize() {
      if (!sky || !ink) return;
      W = sky.clientWidth;
      H = sky.clientHeight;
      ratio = Math.min(2, window.devicePixelRatio || 1);
      sky.width = Math.round(W * ratio);
      sky.height = Math.round(H * ratio);
      ink.setTransform(ratio, 0, 0, ratio, 0, 0);
      fly();
    }

    let resizeObserver: ResizeObserver | null = null;
    if (sky && "ResizeObserver" in window) {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(sky);
    }
    resize();

    const onReducedChange = () => fly();
    reduced.addEventListener("change", onReducedChange);

    let skyObserver: IntersectionObserver | null = null;
    if (hero && "IntersectionObserver" in window) {
      skyObserver = new IntersectionObserver((entries) => {
        hasSky = entries[0]?.isIntersecting ?? true;
        if (!hasSky) silence();
        fly();
      });
      skyObserver.observe(hero);
    }

    return () => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      win.removeEventListener("load", prefetchWhenIdle);
      if (idleId !== undefined && typeof win.cancelIdleCallback === "function") {
        win.cancelIdleCallback(idleId);
      }
      if (fallbackTimer !== undefined) {
        clearTimeout(fallbackTimer);
      }
      cancelAnimationFrame(frame);
      flyRef.current = null;
      restingRef.current = false;
      document.body.classList.remove("still");
      setThemeColor(null);
      getPageParts().forEach((section) => {
        section.inert = false;
      });
      quietBtn?.removeEventListener("click", onQuietClick);
      quietBtn?.removeEventListener("pointerenter", onQuietPointerEnter);
      quietBtn?.removeEventListener("focus", onQuietFocus);
      logoLink?.removeEventListener("click", onLogoClick);
      document.removeEventListener("keydown", onEscape);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      reduced.removeEventListener("change", onReducedChange);
      resizeObserver?.disconnect();
      skyObserver?.disconnect();
      nature.dispose();
      natureRef.current = null;
    };
  }, [endRest, getPageParts, prefetchFirstLandscape, setThemeColor, silence, startRest]);

  return (
    <section
      id="home"
      ref={heroRef}
      className="hero"
      aria-label="The Pause"
      data-scene={selectedScene}
    >
      <div className="land" aria-hidden="true">
        {scenesLoaded && (
          <>
            <picture
              className={selectedScene === 0 ? "scene active" : "scene"}
            >
              <source
                media="(max-width:600px)"
                srcSet="/home/meadow-vertical.webp"
              />
              <img src="/home/meadow.webp" alt="" fetchPriority="low" />
            </picture>
            <img
              className={selectedScene === 1 ? "scene active" : "scene"}
              src="/home/shore.webp"
              alt=""
              fetchPriority="low"
            />
            <img
              className={selectedScene === 2 ? "scene active" : "scene"}
              src="/home/pines.webp"
              alt=""
              fetchPriority="low"
            />
          </>
        )}
        <canvas id="swifts" ref={canvasRef} />
      </div>

      {children}

      <section
        className="rest"
        ref={restRef}
        aria-labelledby="rest-label"
        hidden={!isResting}
      >
        <h2 id="rest-label" className="rest-name">
          One Quiet Minute · The Pause
        </h2>
        <div className="dial">
          <svg viewBox="0 0 204 204" aria-hidden="true">
            <circle cx="102" cy="102" r="99" />
            <circle
              id="progress"
              ref={progressRef}
              cx="102"
              cy="102"
              r="99"
              pathLength={1}
            />
          </svg>
          <i className="mark" aria-hidden="true" />
          <span role="timer">{timerText}</span>
        </div>
        <p aria-live="polite">
          {phrase}
          {phrase === REST_OPENING && <span>Take a breath. Listen. Be here.</span>}
        </p>
        <button id="finish" ref={finishRef} type="button" onClick={endRest}>
          {finishLabel}
        </button>
      </section>

      <div className="foot-controls">
        <button
          type="button"
          className="sound"
          aria-pressed={soundOn}
          onClick={handleToggleSound}
        >
          <span className="wave" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
          <span>{soundLabel}</span>
        </button>
        <div
          className="scenes"
          role="group"
          aria-label="Choose a landscape and soundscape"
        >
          {SCENE_ITEMS.map((item, index) => (
            <button
              key={item.label}
              type="button"
              aria-label={item.label}
              aria-pressed={selectedScene === index}
              onClick={() => handleSwitchScene(index)}
            >
              {scenesLoaded && <img src={item.src} alt="" />}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
