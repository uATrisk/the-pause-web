import type { Viewport } from "next";
import type { ReactNode } from "react";
import { DeskShell } from "@/components/app/desk/DeskShell";
import { DESK } from "@/lib/app-name";

export const viewport: Viewport = { themeColor: DESK };

/** Only the frame. Every page checks the role itself, because layouts do not run on each visit. */
export default function CoordinatorLayout({ children }: { children: ReactNode }) {
  return <DeskShell role="coordinator">{children}</DeskShell>;
}
