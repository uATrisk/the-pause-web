import type { ReactNode } from "react";
import { Sketch, type SketchName } from "./Sketch";

export function Empty({ sketch, title, children }: { sketch: SketchName; title: string; children?: ReactNode }) {
  return (
    <div className="py-10 text-center">
      <Sketch name={sketch} className="mx-auto size-16 text-[#5584a8]" />
      <p className="mt-3 font-heading text-2xl">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-muted-foreground">{children}</div>}
    </div>
  );
}
