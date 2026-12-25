"use client";

import { useEffect, useRef, useState } from "react";
import { quietButton } from "./styles";

/** Someone's own words. When they need more than two lines they are cut, with a button to read them all. */
export function LongText({ text }: { text: string }) {
  const words = useRef<HTMLParagraphElement>(null);
  const [all, setAll] = useState(false);
  const [cut, setCut] = useState(false);

  useEffect(() => {
    if (all) return;
    const measure = () => { if (words.current) setCut(words.current.scrollHeight > words.current.clientHeight + 1); };
    const watch = new ResizeObserver(measure);
    watch.observe(words.current!);
    return () => watch.disconnect();
  }, [all, text]);

  return (
    <>
      <p ref={words} className={`break-words whitespace-pre-line ${all ? "" : "line-clamp-2"}`}>{text}</p>
      {(cut || all) && <button type="button" className={`${quietButton} -mb-2`} aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show less" : "Read all"}</button>}
    </>
  );
}
