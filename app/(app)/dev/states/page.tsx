import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { States } from "@/components/app/States";

export const metadata: Metadata = { title: "States — The Pause" };

/** Every loading, empty and error state in one place. Only on a developer's computer. */
export default function StatesPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <States />;
}
