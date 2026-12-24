import type { ReactNode } from "react";
import { Ink, type InkName } from "./Ink";

export function Empty({ sketch, title, children }: { sketch: InkName; title: string; children?: ReactNode }) {
  return (
    <div className="py-10 text-center">
      <Ink name={sketch} className="mx-auto h-28 w-auto" />
      <p className="mt-4 font-heading text-2xl tracking-[-0.04em]">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-muted-foreground">{children}</div>}
    </div>
  );
}
