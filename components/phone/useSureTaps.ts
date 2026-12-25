import { useEffect, type RefObject } from "react";

/** A thumb rolls a little and rests a little. Within these a touch is a tap. */
const FAR = 28;
const LONG = 900;

/**
 * For a bar that stays on the screen. An iPhone drops the click of a tap when the finger slides a few pixels, or while
 * the page is still rolling after a scroll, so the button does nothing. Here the lifted finger itself counts:
 * wherever it lands in the bar, the nearest button is pressed, once.
 */
export function useSureTaps(bar: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const node = bar.current;
    if (!node) return;
    let from: { x: number; y: number; at: number } | null = null;
    let pressed = -Infinity;
    let own = false;

    const nearest = (x: number, y: number) => {
      const buttons = [...node.querySelectorAll<HTMLElement>("a, button")].filter((b) => b.offsetWidth > 0);
      const away = (b: HTMLElement) => {
        const { left, right, top, bottom } = b.getBoundingClientRect();
        return Math.max(left - x, x - right, 0) + Math.max(top - y, y - bottom, 0);
      };
      return buttons.sort((a, b) => away(a) - away(b))[0];
    };

    const down = (event: TouchEvent) => {
      const touch = event.touches[0];
      from = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY, at: event.timeStamp } : null;
    };
    const up = (event: TouchEvent) => {
      const start = from;
      from = null;
      const touch = event.changedTouches[0];
      if (!start || !touch || event.timeStamp - start.at > LONG) return;
      if (Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > FAR) return;
      const button = nearest(start.x, start.y);
      if (!button) return;
      if (event.cancelable) event.preventDefault();
      pressed = event.timeStamp;
      own = true;
      button.click();
      own = false;
    };
    const cancel = () => { from = null; };
    // The browser may still send a click of its own for the same tap.
    const click = (event: MouseEvent) => {
      if (own || event.timeStamp - pressed > 700) return;
      event.preventDefault();
      event.stopPropagation();
    };

    node.addEventListener("touchstart", down, { passive: true });
    node.addEventListener("touchend", up, { passive: false });
    node.addEventListener("touchcancel", cancel);
    node.addEventListener("click", click, true);
    return () => {
      node.removeEventListener("touchstart", down);
      node.removeEventListener("touchend", up);
      node.removeEventListener("touchcancel", cancel);
      node.removeEventListener("click", click, true);
    };
  }, [bar]);
}
