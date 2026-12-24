import { useEffect, useRef, type RefObject } from "react";

/** Phones, where pop-ups are sheets that rise from the bottom. The same width as in the style sheets. */
export const isSheet = () => matchMedia("(max-width: 600px)").matches;
export const lessMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** As long as `sheet-out` in phone.css. */
export const SHEET_OUT_MS = 180;

const FAR = 110;
const FAST = 0.55;

/** A sheet follows the finger down, and closes when it is let go far enough or fast enough. */
export function useSheet(ref: RefObject<HTMLDialogElement | null>, close: () => void, locked = false) {
  const latest = useRef({ close, locked });
  useEffect(() => { latest.current = { close, locked }; });

  useEffect(() => {
    const sheet = ref.current;
    if (!sheet) return;
    let from: { x: number; y: number; time: number } | null = null;
    let moved = 0;
    let dragging = false;

    const start = (event: TouchEvent) => {
      from = null;
      dragging = false;
      moved = 0;
      const target = event.target as Element;
      if (event.touches.length > 1 || latest.current.locked || !isSheet() || sheet.scrollTop > 0) return;
      if (target.closest("input, textarea, select, .art-view")) return;
      for (let el: Element | null = target; el && el !== sheet; el = el.parentElement) if (el.scrollTop > 0) return;
      const { clientX: x, clientY: y } = event.touches[0];
      from = { x, y, time: event.timeStamp };
    };
    const move = (event: TouchEvent) => {
      if (!from) return;
      const x = event.touches[0].clientX - from.x;
      const y = event.touches[0].clientY - from.y;
      if (!dragging) {
        if (Math.abs(x) > 8 && Math.abs(x) > Math.abs(y)) from = null;
        else if (y < -4) from = null;
        if (!from || y < 6) return;
        dragging = true;
      }
      if (event.cancelable) event.preventDefault();
      moved = Math.max(0, y);
      sheet.style.translate = `0 ${moved}px`;
    };
    const end = (event: TouchEvent) => {
      if (!from || !dragging) return;
      const speed = moved / Math.max(1, event.timeStamp - from.time);
      from = null;
      dragging = false;
      if (event.type === "touchend" && (moved > FAR || (speed > FAST && moved > 30))) {
        latest.current.close();
        setTimeout(() => { sheet.style.translate = ""; }, SHEET_OUT_MS + 60);
      } else {
        sheet.style.translate = "";
        if (!lessMotion()) sheet.animate([{ translate: `0 ${moved}px` }, { translate: "0 0" }], { duration: 220, easing: "cubic-bezier(.2,.9,.25,1)" });
      }
    };

    sheet.addEventListener("touchstart", start, { passive: true });
    sheet.addEventListener("touchmove", move, { passive: false });
    sheet.addEventListener("touchend", end);
    sheet.addEventListener("touchcancel", end);
    return () => {
      sheet.removeEventListener("touchstart", start);
      sheet.removeEventListener("touchmove", move);
      sheet.removeEventListener("touchend", end);
      sheet.removeEventListener("touchcancel", end);
    };
  }, [ref]);
}
