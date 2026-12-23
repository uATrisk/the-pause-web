"use client";

import type { ReactNode } from "react";
import { useSiteModal } from "./SiteModalProvider";

interface BookButtonProps {
  className?: string;
  children?: ReactNode;
}

export function BookButton({ className, children }: BookButtonProps) {
  const { openBook } = useSiteModal();

  return (
    <button
      type="button"
      className={className}
      data-book=""
      onClick={openBook}
    >
      {children ?? "Book a session"}
    </button>
  );
}
