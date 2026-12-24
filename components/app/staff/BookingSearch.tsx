"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { BookingStatus, CoordinatorBookingDto } from "@/lib/contracts";
import { addDays, dayMonth, daysBetween, groupByDay, longDay } from "@/lib/dates";
import { DateJump } from "../DateField";
import { Empty } from "../Empty";
import { bar, field, outlineButton, wide } from "../styles";
import { STATUS } from "../words";
import { BookingList } from "./BookingList";
import { MAX_DAYS } from "./range";

/** Only the dates go in the web address. Names and filters stay on this screen. */
export function BookingSearch({ bookings, from, to }: { bookings: CoordinatorBookingDto[]; from: string; to: string }) {
  const router = useRouter();
  const [loading, start] = useTransition();
  const [search, setSearch] = useState("");
  const [therapist, setTherapist] = useState("");
  const [status, setStatus] = useState<BookingStatus | "">("");

  const therapists = new Map(bookings.map((b) => [b.therapistId, b.therapistName]));
  const text = search.trim().toLowerCase();
  const found = bookings.filter(
    (b) =>
      (!therapist || b.therapistId === therapist) &&
      (!status || b.status === status) &&
      (!text || [b.patientName, b.reference, b.patientEmail].some((part) => part.toLowerCase().includes(text)) ||
        // A mobile number, however it is written: 98765 43210, +91 98765…
        (/^[\d\s+()-]{4,}$/.test(text) && b.patientPhone.includes(text.replace(/\D/g, "").replace(/^0/, ""))))
  );
  const filtered = Boolean(text || therapist || status);

  /** The other end moves along when the days would be the wrong way round, or more than fit. */
  function show(next: { from: string } | { to: string }) {
    const length = daysBetween(from, to);
    const fits = (days: number) => days >= 0 && days < MAX_DAYS;
    const range = "from" in next
      ? { from: next.from, to: fits(daysBetween(next.from, to)) ? to : addDays(next.from, length) }
      : { from: fits(daysBetween(from, next.to)) ? from : addDays(next.to, -length), to: next.to };
    start(() => router.push(`/coordinator/bookings?from=${range.from}&to=${range.to}`));
  }

  return (
    <div className={`${wide} sm:pt-4 pb-12`}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[1fr_13rem_13rem_10.5rem_10.5rem]" role="group" aria-label="Find bookings">
        <input id="search" aria-label="Patient name or reference, mobile or email" placeholder="Name, mobile or reference" type="search" autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} className={`${field} app-search pl-11! max-lg:col-span-2`} />
        <select id="therapist" aria-label="Therapist" value={therapist} onChange={(e) => setTherapist(e.target.value)} className={`${field} min-w-0`}>
          <option value="">All therapists</option>
          {[...therapists].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        <select id="status" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as BookingStatus | "")} className={`${field} min-w-0`}>
          <option value="">Any status</option>
          {(Object.keys(STATUS) as BookingStatus[]).map((s) => (
            <option key={s} value={s}>{s === "expired" ? "Not paid in time" : STATUS[s]}</option>
          ))}
        </select>
        <DateJump aria-label="From" before="From" value={from} text={dayMonth} onPick={(date) => show({ from: date })} />
        <DateJump aria-label="To" before="To" value={to} text={dayMonth} onPick={(date) => show({ to: date })} />
      </div>

      <p role="status" className="mt-6 text-muted-foreground">
        {loading ? "Loading…" : found.length === 1 ? "1 booking" : `${found.length} bookings`}
        {!loading && filtered && ` of ${bookings.length}`}
      </p>
      {found.length === 0 ? (
        <Empty sketch="notebook" title={filtered ? "No booking matches" : "No bookings on these days"}>
          {filtered && (
            <button type="button" className={`${outlineButton} mt-3`} onClick={() => { setSearch(""); setTherapist(""); setStatus(""); }}>
              Clear search and filters
            </button>
          )}
        </Empty>
      ) : (
        groupByDay(found).map(([day, items]) => (
          <section key={day} aria-label={longDay(day)} className="mt-6">
            <h2 className={bar}>{longDay(day)}</h2>
            <BookingList bookings={items} />
          </section>
        ))
      )}
    </div>
  );
}
