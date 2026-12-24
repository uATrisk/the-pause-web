import type { ReactNode } from "react";
import { Stamp, type SketchName } from "./Sketch";

export function Empty({ sketch, title, children }: { sketch: SketchName; title: string; children?: ReactNode }) {
  return (
    <div className="py-10 text-center">
      <Stamp name={sketch} className="mx-auto size-16" />
      <p className="mt-4 font-heading text-2xl tracking-[-0.04em]">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-muted-foreground">{children}</div>}
    </div>
  );
}
