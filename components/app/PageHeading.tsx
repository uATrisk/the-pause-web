import type { ReactNode } from "react";
import { Ink, type InkName } from "./Ink";
import { narrow, wide as wideColumn } from "./styles";

/** The title at the top of a screen, on the same paper as the public pages. */
export function PageHeading({ title, sketch, picture, back, actions, wide = false, children }: {
  title: string;
  sketch?: InkName;
  /** Before the title, such as a photo. */
  picture?: ReactNode;
  /** The way back, on phones only: a BackLink or BackButton. */
  back?: ReactNode;
  wide?: boolean;
  /** Buttons beside the title, below it on a phone. */
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={`${wide ? `${wideColumn} pb-5 sm:pt-5 md:pt-9 md:pb-6` : `${narrow} pb-4 sm:pt-6 sm:pb-2 md:pt-10`} ${back ? "" : "max-sm:pt-4"}`}>
      {back}
      <div className={actions ? "flex flex-wrap items-end justify-between gap-x-6 gap-y-3" : ""}>
      <div className={`flex min-w-0 ${picture ? "items-center gap-4" : "items-start justify-between gap-5"}`}>
      {picture}
      <div className="min-w-0">
        <h1 tabIndex={-1} className={`break-words ${wide ? "md:text-[2.75rem] md:leading-[1.08]" : "md:text-[3.25rem] md:leading-[1.06]"} ${title.length > 26 && picture ? "text-[1.6rem]" : "text-[clamp(2rem,9.2vw,2.25rem)]"} leading-[1.08]`}>
          {title}
        </h1>
        {children && <div className={`text-muted-foreground ${wide ? "mt-1.5" : "mt-1.5 sm:mt-3 sm:text-[1.05rem] md:text-lg"}`}>{children}</div>}
      </div>
      {sketch && <Ink name={sketch} className="-mt-2 h-24 w-auto md:h-32" />}
      </div>
      {actions && <div className="flex gap-3 max-sm:w-full">{actions}</div>}
      </div>
    </div>
  );
}
