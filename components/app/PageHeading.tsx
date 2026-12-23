import type { ReactNode } from "react";
import { Sketch, type SketchName } from "./Sketch";

/** The textured band at the top of a screen. */
export function PageHeading({ title, sketch, wide = false, children }: {
  title: string;
  sketch?: SketchName;
  wide?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="app-paper">
      <div className={`mx-auto flex items-center justify-between gap-6 px-5 ${wide ? "max-w-6xl py-6 md:py-8" : "max-w-[42.5rem] py-9 md:py-12"}`}>
        <div className="min-w-0">
          <h1 tabIndex={-1} className={wide ? "text-3xl leading-tight md:text-4xl" : "text-4xl leading-tight md:text-5xl"}>
            {title}
          </h1>
          {children && <div className="mt-2 text-lg text-muted-foreground">{children}</div>}
        </div>
        {sketch && <Sketch name={sketch} className={wide ? "size-12 max-sm:hidden" : "size-16 max-sm:size-12"} />}
      </div>
    </div>
  );
}
