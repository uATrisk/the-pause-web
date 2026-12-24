"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Room above a held card, and how far each card's edge shows above the next (pages.css has the same numbers). */
const DECK_TOP = 14;
const DECK_EDGE = 8;
const DECK_EDGES = 3;
/** Longer than "Read more" takes to close (site.css). */
const CLOSING = 500;

/**
 * Therapist cards (`.sp-deck`) that slide over each other while scrolling, like cards on a table. Nothing else does.
 * The browser does the moving itself (`position: sticky`), so nothing runs during a scroll. This only measures: each
 * card is at least as tall as the ones it covers, and one that is open, too tall for the screen or much taller than
 * the others just scrolls. Without JavaScript and with less motion everything is a plain page.
 */
export function Stack() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const decks = [...document.querySelectorAll<HTMLElement>(".sp-deck")];
    if (decks.length === 0) return;

    /** The part of the screen that is always free: without the phone's address bar and the bar at the bottom. */
    const probe = document.createElement("i");
    probe.className = "stack-screen";
    document.body.append(probe);

    const timers = new Set<number>();
    function later(work: () => void, ms: number) {
      const timer = window.setTimeout(() => { timers.delete(timer); work(); }, ms);
      timers.add(timer);
    }

    const cardsOf = (deck: HTMLElement) => [...deck.children] as HTMLElement[];
    const isOpen = (card: HTMLElement) => card.querySelector("details[open]") !== null;

    function sortDeck(deck: HTMLElement) {
      const cards = cardsOf(deck);
      for (const card of cards) card.style.minHeight = "";
      const room = probe.offsetHeight - DECK_TOP - DECK_EDGE * DECK_EDGES - 8;
      const heights = cards.map((card) => (isOpen(card) ? Infinity : card.offsetHeight));
      const usual = [...heights].sort((a, b) => a - b)[Math.floor((heights.length - 1) / 2)];
      let height = 0;
      cards.forEach((card, i) => {
        const held = heights[i] <= Math.min(room, usual * 1.35);
        if (held) height = Math.max(height, heights[i]);
        card.classList.toggle("is-held", held);
        card.style.minHeight = held ? `${height}px` : "";
        card.style.setProperty("--edge", String(Math.min(i, DECK_EDGES)));
      });
    }

    let last = "";
    function measure() {
      const now = `${window.innerWidth} ${probe.offsetHeight} ${getComputedStyle(root).fontSize}`;
      if (now !== last) decks.forEach(sortDeck);
      last = now;
    }

    const turn = () => {
      root.classList.toggle("stacking", !reduced.matches);
      last = "";
      measure();
    };

    /** Where something is on the page when nothing is held. */
    function placeOf(element: Element) {
      const held = root.classList.contains("stacking");
      root.classList.remove("stacking");
      const top = element.getBoundingClientRect().top + window.scrollY;
      root.classList.toggle("stacking", held);
      return top;
    }

    // A held card is already on the screen, so the browser would not scroll to it.
    function goTo(id: string) {
      const target = id && document.getElementById(id);
      if (!target || !target.closest(".sp-deck")) return;
      window.scrollTo({ top: placeOf(target) - DECK_TOP });
    }
    function onClick(event: MouseEvent) {
      const link = (event.target as Element).closest?.("a[href*='#']");
      if (!(link instanceof HTMLAnchorElement) || event.metaKey || event.ctrlKey) return;
      if (link.pathname !== window.location.pathname || !link.hash) return;
      const id = decodeURIComponent(link.hash.slice(1));
      if (!document.getElementById(id)?.closest(".sp-deck")) return;
      // Nothing is held on the way there, so the browser and the router see where the card really is.
      root.classList.remove("stacking");
      requestAnimationFrame(() => goTo(id));
      later(() => root.classList.toggle("stacking", !reduced.matches), 900);
    }

    // Someone who uses the Tab key may come to something that another card covers.
    function onFocus(event: FocusEvent) {
      const target = event.target as HTMLElement;
      if (!target.matches(":focus-visible") || !target.closest(".sp-deck")) return;
      // The browser scrolls to it first, and that may glide.
      later(() => uncover(target), 50);
      later(() => uncover(target), 450);
    }
    function uncover(target: HTMLElement) {
      if (document.activeElement !== target) return;
      const { left, top, width, height } = target.getBoundingClientRect();
      const seen = document.elementFromPoint(left + width / 2, top + height / 2);
      if (seen && !target.contains(seen) && !seen.contains(target) && seen.closest("main, footer")) {
        // As far as its card is not covered yet.
        const card = target.closest<HTMLElement>(".is-held");
        const uncovered = card ? placeOf(card) - parseFloat(getComputedStyle(card).top) : Infinity;
        window.scrollTo({ top: Math.min(placeOf(target) - window.innerHeight / 3, uncovered), behavior: "instant" });
      }
    }

    // Opening a card lets go of it. It must stay where it is under the finger.
    function onSummary(event: MouseEvent) {
      const summary = (event.target as Element).closest?.("summary");
      const card = summary?.closest<HTMLElement>(".sp-deck > *");
      const details = summary?.parentElement;
      if (!card || !(details instanceof HTMLDetailsElement)) return;
      event.preventDefault();
      const before = card.getBoundingClientRect().top;
      details.open = !details.open;
      // While it closes, it is still as tall as before.
      if (details.open) sortDeck(card.parentElement as HTMLElement);
      else later(() => sortDeck(card.parentElement as HTMLElement), CLOSING);
      if (!root.classList.contains("stacking")) return;
      const natural = placeOf(card) - window.scrollY;
      if (details.open) window.scrollBy({ top: natural - before, behavior: "instant" });
      else if (natural < DECK_TOP) window.scrollBy({ top: natural - DECK_TOP, behavior: "instant" });
    }

    const observer = new ResizeObserver(measure);
    turn();
    for (const part of [...decks, probe]) observer.observe(part);
    if (window.location.hash) requestAnimationFrame(() => goTo(decodeURIComponent(window.location.hash.slice(1))));
    // The letters may arrive later and change how tall the cards are.
    document.fonts?.ready.then(() => { last = ""; if (probe.isConnected) measure(); });
    reduced.addEventListener("change", turn);
    document.addEventListener("click", onClick);
    document.addEventListener("focusin", onFocus);
    decks.forEach((deck) => deck.addEventListener("click", onSummary));
    return () => {
      observer.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
      probe.remove();
      root.classList.remove("stacking");
      reduced.removeEventListener("change", turn);
      document.removeEventListener("click", onClick);
      document.removeEventListener("focusin", onFocus);
      decks.forEach((deck) => deck.removeEventListener("click", onSummary));
    };
  }, [pathname]);

  return null;
}
