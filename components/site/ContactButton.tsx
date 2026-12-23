"use client";

import type { ReactNode } from "react";
import { useSiteModal } from "./SiteModalProvider";

interface ContactButtonProps {
  className?: string;
  children?: ReactNode;
}

export function ContactButton({ className, children }: ContactButtonProps) {
  const { openContact } = useSiteModal();

  return (
    <button
      type="button"
      className={className}
      data-contact=""
      onClick={openContact}
    >
      {children ?? "Get in touch"}
    </button>
  );
}
