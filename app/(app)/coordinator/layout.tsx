import type { ReactNode } from "react";
import { AppShell } from "@/components/app/AppShell";

/** Only the frame. Every page checks the role itself, because layouts do not run on each visit. */
export default function CoordinatorLayout({ children }: { children: ReactNode }) {
  return <AppShell role="coordinator">{children}</AppShell>;
}
