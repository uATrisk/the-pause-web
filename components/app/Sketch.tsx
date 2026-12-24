import type { ReactNode } from "react";

/** Hand-drawn icons, copied from components/site/SiteSymbols.tsx. */
const DRAWINGS = {
  calendar: (
    <>
      <path strokeWidth="5.6" d="M21 29Q50 26 79 29Q83 55 79 81Q50 84 21 81Q17 55 21 29ZM20 44Q50 42 80 44" />
      <path strokeWidth="5.6" d="M35 18V33M65 18V33" />
      <path strokeWidth="5.2" d="M36 62L46 70L65 54" />
    </>
  ),
  clock: (
    <>
      <path strokeWidth="5.6" d="M50 17C70 16 84 30 83 50C82 70 69 83 49 83C29 82 16 69 17 49C18 29 31 18 50 17Z" />
      <path strokeWidth="5.6" d="M50 31V51L64 60" />
    </>
  ),
  notebook: (
    <>
      <path strokeWidth="5.4" d="M17 24Q34 19 50 28Q66 19 83 24V74Q66 69 50 78Q34 69 17 74ZM50 28V78" />
      <path strokeWidth="4.2" d="M26 39Q34 37 42 40M26 51Q34 49 41 52M26 62Q33 61 39 63M58 40Q66 38 74 40M58 52Q65 50 73 52" />
      <path strokeWidth="4.8" d="M62 64L85 41" />
    </>
  ),
  cup: (
    <>
      <path fill="currentColor" d="M23 43Q22 73 45 73Q68 73 67 43Z" />
      <path strokeWidth="5.6" d="M66 47Q81 44 80 56Q79 67 64 65M17 79Q46 84 74 79" />
      <path strokeWidth="4.8" d="M35 33Q31 24 38 16M50 32Q46 22 53 14" />
    </>
  ),
  chair: (
    <>
      <path fill="currentColor" d="M27 25Q29 19 50 19Q71 19 73 25L71 49H29Z" />
      <path strokeWidth="5.6" d="M22 47V61Q22 66 28 66H72Q78 66 78 61V47M28 56H72M31 66L28 85M69 66L72 85" />
      <path strokeWidth="4.6" d="M22 47H30M70 47H78" />
    </>
  ),
  door: (
    <>
      <path strokeWidth="5.6" d="M29 84V21Q29 17 34 17H66Q71 17 71 21V84M19 85H81" />
      <path strokeWidth="4.6" d="M38 28H62V47H38ZM38 56H62V75H38Z" />
    </>
  ),
  moon: (
    <>
      <path fill="currentColor" d="M62 19A33 33 0 1 0 80 73A26 26 0 1 1 62 19Z" />
      <path strokeWidth="4.8" d="M72 28V38M67 33H77M82 47V53M79 50H85" />
    </>
  ),
  tangle: (
    <path strokeWidth="2.4" d="M4 67C16 58 27 83 53 68S82 34 65 28S23 41 24 60S68 90 70 57S55 4 38 29S8 74 40 67S92 31 68 23S13 47 28 66S92 52 76 42S31 12 31 40S46 89 60 64S68 10 39 34S21 83 51 68S84 30 57 37S30 58 39 61S62 60 61 44S30 51 46 51C62 51 74 71 96 52" />
  ),
  rain: (
    <>
      <path fill="currentColor" d="M25 51C9 50 9 31 27 29C31 13 56 11 62 28Q78 21 79 37C94 40 88 54 77 54Q46 50 25 51Z" />
      <path strokeWidth="4.7" d="m29 60-5 7m20-7-9 14m22-13-4 7m17-6-10 16M48 76l-4 6m35-18-4 6" />
    </>
  ),
  pin: (
    <>
      <path strokeWidth="5.6" d="M50 85Q27 59 27 40C27 25 37 16 50 16C63 16 73 25 73 40Q73 59 50 85Z" />
      <circle cx="50" cy="40" r="10" strokeWidth="5.2" />
    </>
  ),
  lock: (
    <>
      <path strokeWidth="5.6" d="M24 47Q50 43 76 47Q79 65 76 83Q50 87 24 83Q21 65 24 47ZM34 45V33Q35 17 50 17Q65 17 66 33V45" />
      <path strokeWidth="5.2" d="M50 60V70" />
    </>
  ),
  battery: (
    <>
      <path strokeWidth="5.6" d="M14 33Q46 29 78 33Q81 50 78 68Q46 72 14 68Q11 50 14 33ZM88 44V57" />
      <path fill="currentColor" strokeWidth="2.4" d="M22 42Q27 40 32 41L31 60Q27 61 23 60Z" />
    </>
  ),
  /* The two people from the logo. */
  people: (
    <path
      transform="translate(26.5 34) scale(0.3)"
      stroke="none"
      fill="currentColor"
      d="M2.25 1.70Q23.25 -1.36 46.50 0.00L45.00 81.60C45.00 115.60 55.50 132.60 71.25 134.30L69.75 172.55C27.00 171.70 -1.50 139.40 -1.50 85.00ZM56.78 -36.00A28.5 28.5 0 1 0 -0.31 -36.00A28.5 28.5 0 1 0 56.78 -36.00ZM103.50 28.90Q126.75 25.84 147.75 27.20L151.50 85.00C151.50 139.40 123.00 171.70 77.25 172.55L78.75 134.30C94.50 132.60 105.00 115.60 105.00 81.60ZM149.15 -7.66A27.3 27.3 0 1 0 94.53 -7.66A27.3 27.3 0 1 0 149.15 -7.66Z"
    />
  ),
} satisfies Record<string, ReactNode>;

export type SketchName = keyof typeof DRAWINGS;

export function Sketch({ name, className = "size-10" }: { name: SketchName; className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {DRAWINGS[name]}
    </svg>
  );
}

const NOTES: Partial<Record<SketchName, string>> = {
  calendar: "rotate-3 bg-[#c9e1f5]",
  chair: "-rotate-3 bg-[#87dbaf]",
  clock: "rotate-3 bg-[#fff0a5]",
  cup: "-rotate-3 bg-[#fff0a5]",
  door: "-rotate-3 bg-[#ffd2a8]",
  lock: "rotate-3 bg-[#87dbaf]",
  notebook: "-rotate-3 bg-[#ff945b]",
  tangle: "-rotate-3 bg-[#ff90be]",
  rain: "rotate-3 bg-[#76ccff]",
  moon: "rotate-3 bg-[#87dbaf]",
  battery: "rotate-3 bg-[#fff0a5]",
};

/** The drawing on a tilted, coloured paper note. One drawing always has the same colour. */
export function Stamp({ name, className = "size-13" }: { name: SketchName; className?: string }) {
  return (
    <span aria-hidden="true" className={`app-stamp ${NOTES[name] ?? "rotate-3 bg-[#c9e1f5]"} ${className}`}>
      <Sketch name={name} className="size-[76%]" />
    </span>
  );
}
