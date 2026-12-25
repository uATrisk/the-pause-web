"use client";

import { useEffect, useRef, useState } from "react";
import type { PatientListDto } from "@/lib/contracts";
import { dayMonth, indiaDate } from "@/lib/dates";
import { formatFee, formatPhone, formatTime } from "@/lib/format";
import { findPatients } from "@/server/actions/coordinator";
import { ActionError, type Failure } from "../ActionError";
import { Empty } from "../Empty";
import { PendingLink } from "../PendingLink";
import { field, tapLink } from "../styles";

const TYPING_MS = 300;
const day = (at: string) => dayMonth(indiaDate(at));

/** Everyone who has booked. The words typed here are sent to the server, but never stand in the web address. */
export function PatientSearch({ first }: { first: PatientListDto }) {
  const [text, setText] = useState("");
  const [list, setList] = useState(first);
  const [seen, setSeen] = useState(first);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Failure | null>(null);
  const asked = useRef(0);
  // The page was loaded again, and nothing is being searched.
  if (first !== seen) {
    setSeen(first);
    if (!text.trim()) setList(first);
  }

  useEffect(() => {
    const find = text.trim();
    const mine = ++asked.current;
    if (!find) return;
    const timer = setTimeout(async () => {
      const result = await findPatients({ find }).catch(() => null);
      if (mine !== asked.current) return; // Something newer was typed.
      setBusy(false);
      if (!result) setError({ code: "SERVER_ERROR", message: "We could not reach The Pause. Check your internet and try again." });
      else if (result.ok) { setList(result.data); setError(null); } else setError(result.error);
    }, TYPING_MS);
    return () => clearTimeout(timer);
  }, [text]);

  function type(value: string) {
    setText(value);
    setError(null);
    setBusy(Boolean(value.trim()));
    if (!value.trim()) setList(first);
  }

  const { patients, total } = list;
  return (
    <>
      <input
        type="search" aria-label="Name, mobile, email or booking number" placeholder="Name, mobile, email or booking number" autoComplete="off" maxLength={100}
        value={text} onChange={(e) => type(e.target.value)} className={`${field} app-search max-w-xl pl-11!`}
      />
      <p role="status" className="mt-4 mb-2 text-muted-foreground">
        {busy ? "Searching…" : total === 1 ? "1 patient" : `${total} patients`}
        {!busy && total > patients.length && `, the newest ${patients.length} are shown. Search to find the others.`}
      </p>
      <ActionError error={error} />
      {patients.length === 0 && !busy ? (
        <Empty sketch="notebook" title={text.trim() ? "Nobody matches" : "No patients yet"}>{!text.trim() && "People show here after their first booking."}</Empty>
      ) : (
        <div className={`@container transition-opacity duration-200 ${busy ? "opacity-60" : ""}`}>
          <ul className="app-list divide-y rounded-2xl border border-line bg-white">
            <li aria-hidden="true" className="hidden grid-cols-[1.5fr_1.6fr_6rem_8.5rem_6.5rem_7rem] gap-x-4 px-5 py-2.5 text-sm font-bold text-muted-foreground @4xl:grid">
              <span>Name</span><span>Contact</span><span>Sessions</span><span>Next session</span><span>Last one</span><span className="text-right">Paid</span>
            </li>
            {patients.map((p) => (
              <li key={p.id} className="app-tap grid gap-x-4 px-5 py-3 @4xl:grid-cols-[1.5fr_1.6fr_6rem_8.5rem_6.5rem_7rem] @4xl:items-center">
                <PendingLink href={`/coordinator/patients/${p.id}`} className={`${tapLink} app-open min-h-0! break-words`}>{p.name}</PendingLink>
                <span className="min-w-0 text-muted-foreground @4xl:text-sm">
                  <span className="block">{formatPhone(p.phone)}</span>
                  <span className="hidden break-all @4xl:block">{p.email}</span>
                </span>
                <span className="@max-4xl:hidden">{p.sessions}</span>
                <span className="@max-4xl:hidden">{p.next ? <>{day(p.next)}, {formatTime(p.next)}</> : "None"}</span>
                <span className="@max-4xl:hidden">{p.last ? day(p.last) : "None"}</span>
                <span className="text-right tabular-nums @max-4xl:hidden">{formatFee(p.paidPaise)}</span>
                <span className="text-muted-foreground @4xl:hidden">
                  {p.sessions === 1 ? "1 session" : `${p.sessions} sessions`}{p.next ? `, next ${day(p.next)}` : p.last ? `, last ${day(p.last)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
