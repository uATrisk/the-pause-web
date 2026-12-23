"use client";

import type { ReactNode } from "react";
import { useSiteModal } from "./SiteModalProvider";

interface PrintButtonProps {
  className: string;
  ariaLabel: string;
  fullSrc: string;
  alt: string;
  mirrored?: boolean;
  children: ReactNode;
}

export function PrintButton({
  className,
  ariaLabel,
  fullSrc,
  alt,
  mirrored,
  children,
}: PrintButtonProps) {
  const { openArt } = useSiteModal();

  return (
    <button
      type="button"
      className={className}
      aria-label={ariaLabel}
      onClick={() => openArt({ src: fullSrc, alt, mirrored })}
    >
      {children}
    </button>
  );
}
