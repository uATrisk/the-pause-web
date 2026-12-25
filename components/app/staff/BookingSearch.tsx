"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { BookingStatus, CoordinatorBookingDto } from "@/lib/contracts";
import { addDays, dayMonth, daysBetween, groupByDay, longDay, startsMonth } from "@/lib/dates";
import { DateJump } from "../DateField";
import { DayName } from "../desk/DayName";
import { Empty } from "../Empty";
import { field, outlineButton, wide } from "../styles";
import { STATUS } from "../words";
import { BookingList } from "./BookingList";
import { MAX_DAYS } from "./range";

/** What was typed and chosen, so it is still there after opening a booking and coming back. Never saved anywhere. */
let kept: { search: string; therapist: string; status: BookingStatus | "" } = { search: "", therapist: "", status: "" };

/** Only the dates go in the web address. Names and filters stay on this screen. */
export function BookingSearch({ bookings, from, to, today }: { bookings: CoordinatorBookingDto[]; from: string; to: string; today: string }) {
  const router = useRouter();
  const [loading, start] = useTransition();
  const [search, setSearch] = useState(kept.search);
  const [therapist, setTherapist] = useState(kept.therapist);
  const [status, setStatus] = useState(kept.status);
  useEffect(() => { kept = { search, therapist, status }; }, [search, therapist, status]);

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
  const byDay = groupByDay(found);
  const days = byDay.map(([day]) => day);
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
    <div className={wide}>
      <div className="grid grid-cols-2 gap-3 min-[1200px]:grid-cols-[1fr_12rem_12rem_10rem_10rem]" role="group" aria-label="Find bookings">
        <input id="search" aria-label="Patient name or reference, mobile or email" placeholder="Name, mobile or reference" type="search" autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} className={`${field} app-search pl-11! max-[1199px]:col-span-2`} />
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

      <p role="status" className="mt-5 text-muted-foreground min-[1200px]:mb-3">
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
        byDay.map(([day, items], i) => (
          <section key={day} aria-label={longDay(day)} className="mt-7 min-[1200px]:mt-0 min-[1200px]:grid min-[1200px]:grid-cols-[8rem_1fr] min-[1200px]:border-t min-[1200px]:last:border-b">
            <h2 className="mb-1 text-[1.45rem] min-[1200px]:hidden">{longDay(day)}</h2>
            <DayName day={day} today={today} month={startsMonth(days, i, today)} className="pt-5 max-[1199px]:hidden" />
            <BookingList bookings={items} plain />
          </section>
        ))
      )}
    </div>
  );
}
