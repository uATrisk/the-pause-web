import type { ReactNode } from "react";
import { Stamp, type SketchName } from "./Sketch";
import { narrow, wide as wideColumn } from "./styles";

/** The title at the top of a screen, on the same paper as the public pages. */
export function PageHeading({ title, sketch, wide = false, children }: {
  title: string;
  sketch?: SketchName;
  wide?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={`${wide ? `${wideColumn} pt-4 pb-1 md:pt-6` : `${narrow} pt-6 pb-2 md:pt-10`} flex items-start justify-between gap-5`}>
      <div className="min-w-0">
        <h1 tabIndex={-1} className={`break-words ${wide ? "text-3xl leading-tight md:text-[2.6rem]" : "text-[clamp(2.1rem,9.4vw,2.6rem)] leading-[1.06] md:text-[3.25rem]"}`}>
          {title}
        </h1>
        {children && <div className={`text-muted-foreground ${wide ? "mt-1.5" : "mt-3 text-[1.05rem] md:text-lg"}`}>{children}</div>}
      </div>
      {sketch && <Stamp name={sketch} className={`mt-1 ${wide ? "size-12 max-sm:hidden" : "size-13 md:size-16"}`} />}
    </div>
  );
}
