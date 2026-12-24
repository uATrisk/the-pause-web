"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import type { BookingStatus, CoordinatorBookingDto } from "@/lib/contracts";
import { daysBetween, groupByDay, isDate, longDay } from "@/lib/dates";
import { Empty } from "../Empty";
import { FieldError } from "../Notice";
import { bar, field, label, outlineButton, wide } from "../styles";
import { STATUS } from "../words";
import { BookingList } from "./BookingList";
import { MAX_DAYS } from "./range";

/** Only the dates go in the web address. Names and filters stay on this screen. */
export function BookingSearch({ bookings, from, to }: { bookings: CoordinatorBookingDto[]; from: string; to: string }) {
  const router = useRouter();
  const [loading, start] = useTransition();
  const [rangeError, setRangeError] = useState("");
  const [search, setSearch] = useState("");
  const [therapist, setTherapist] = useState("");
  const [status, setStatus] = useState<BookingStatus | "">("");

  const therapists = new Map(bookings.map((b) => [b.therapistId, b.therapistName]));
  const text = search.trim().toLowerCase();
  const found = bookings.filter(
    (b) =>
      (!therapist || b.therapistId === therapist) &&
      (!status || b.status === status) &&
      (!text || b.patientName.toLowerCase().includes(text) || b.reference.toLowerCase().includes(text))
  );
  const filtered = Boolean(text || therapist || status);

  function showDates(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = { from: data.get("from"), to: data.get("to") };
    if (!isDate(next.from) || !isDate(next.to)) return setRangeError("Choose both dates.");
    const days = daysBetween(next.from, next.to) + 1;
    if (days < 1) return setRangeError("The last day must be after the first day.");
    if (days > MAX_DAYS) return setRangeError(`Choose ${MAX_DAYS} days or fewer.`);
    setRangeError("");
    const address = `/coordinator/bookings?from=${next.from}&to=${next.to}`;
    start(() => router.push(address));
  }

  return (
    <div className={`${wide} pt-4 pb-12`}>
      <form onSubmit={showDates} noValidate className="grid grid-cols-2 items-end gap-3 sm:flex">
        <div className="min-w-0">
          <label className={label} htmlFor="from">First day</label>
          <input key={from} id="from" name="from" type="date" defaultValue={from} className={field}
            aria-invalid={Boolean(rangeError)} aria-describedby="range-error" />
        </div>
        <div className="min-w-0">
          <label className={label} htmlFor="to">Last day</label>
          <input key={to} id="to" name="to" type="date" defaultValue={to} className={field}
            aria-invalid={Boolean(rangeError)} aria-describedby="range-error" />
        </div>
        <button className={`${outlineButton} max-sm:col-span-2`} disabled={loading}>{loading ? "Loading…" : "Show these days"}</button>
      </form>
      <div aria-live="polite"><FieldError id="range-error">{rangeError}</FieldError></div>

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-[2fr_1fr_1fr]">
        <div className="max-md:col-span-2">
          <label className={label} htmlFor="search">Patient name or reference</label>
          <input id="search" type="search" autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} className={field} />
        </div>
        <div>
          <label className={label} htmlFor="therapist">Therapist</label>
          <select id="therapist" value={therapist} onChange={(e) => setTherapist(e.target.value)} className={field}>
            <option value="">All therapists</option>
            {[...therapists].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="status">Status</label>
          <select id="status" value={status} onChange={(e) => setStatus(e.target.value as BookingStatus | "")} className={field}>
            <option value="">Any status</option>
            {(Object.keys(STATUS) as BookingStatus[]).map((s) => (
              <option key={s} value={s}>{s === "expired" ? "Not paid in time" : STATUS[s]}</option>
            ))}
          </select>
        </div>
      </div>

      <p role="status" className="mt-6 text-muted-foreground">
        {found.length === 1 ? "1 booking" : `${found.length} bookings`}
        {filtered && ` of ${bookings.length}`}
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
