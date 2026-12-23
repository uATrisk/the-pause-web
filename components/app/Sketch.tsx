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
  pause: <path fill="currentColor" stroke="none" d="M22 14H42V86H22ZM58 14H78V86H58Z" />,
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

export function PauseMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="size-8 shrink-0">
      <rect width="32" height="32" rx="7" fill="#102949" />
      <path fill="#faf8ed" d="M7 5h7v22H7zm11 0h7v22h-7z" />
    </svg>
  );
}
