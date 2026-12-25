import type { Metadata } from "next";
import { Bars } from "@/components/app/desk/Bars";
import { Figures, Panel } from "@/components/app/desk/Panel";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { MoneyDates, type Preset } from "@/components/app/staff/MoneyDates";
import { tapLink, wide } from "@/components/app/styles";
import { METHOD } from "@/components/app/words";
import type { MoneyRowDto } from "@/lib/contracts";
import { addDays, dayMonth, daysBetween, indiaDate, indiaToday, isDate } from "@/lib/dates";
import { formatFee, formatTime } from "@/lib/format";
import { getMoney, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Money · Admin · The Pause" };

const YEAR = 366;
const ROWS = 100;
const WHAT = { received: "Received", refunded: "Refunded", refund_waiting: "Refund on its way" };

function presetsOf(today: string): Preset[] {
  const month = `${today.slice(0, 7)}-01`;
  const lastEnd = addDays(month, -1);
  const year = Number(today.slice(0, 4)) - (today.slice(5) < "04-01" ? 1 : 0);
  return [
    { name: "This month", from: month, to: today },
    { name: "Last month", from: `${lastEnd.slice(0, 7)}-01`, to: lastEnd },
    { name: "Last 7 days", from: addDays(today, -6), to: today },
    { name: "Last 90 days", from: addDays(today, -89), to: today },
    { name: "This financial year", from: `${year}-04-01`, to: today },
    { name: "Last financial year", from: `${year - 1}-04-01`, to: `${year}-03-31` },
  ];
}

const way = (row: MoneyRowDto) => (row.way === "online" ? `Online${row.isTest ? ", test" : ""}` : METHOD[row.way]);
const number = "text-right tabular-nums";

export default async function MoneyPage({ searchParams }: PageProps<"/coordinator/money">) {
  await requireRole("coordinator");
  const asked = await searchParams;
  const presets = presetsOf(indiaToday());
  let { from, to } = presets[0];
  if (isDate(asked.from) && isDate(asked.to)) {
    const days = daysBetween(asked.from, asked.to) + 1;
    if (days >= 1 && days <= YEAR) ({ from, to } = { from: asked.from, to: asked.to });
  }
  const m = await getMoney({ from, to });
  const file = (sheet: string) => `/coordinator/money/download?from=${from}&to=${to}&sheet=${sheet}`;
  const days = `${dayMonth(from)} to ${dayMonth(to)}`;
  return (
    <>
      <PageHeading wide title="Money">{m.testMoney && "Some of these are test payments. No real money moved for them."}</PageHeading>
      <div className={`${wide} grid gap-5 pb-10 sm:pt-3`}>
        <MoneyDates from={from} to={to} presets={presets} />
        <Figures
          items={[
            { name: "Received", value: formatFee(m.receivedPaise), more: `${formatFee(m.onlinePaise)} online, ${formatFee(m.clinicPaise)} at the clinic` },
            { name: "Refunded", value: formatFee(m.refundedPaise), more: m.waitingPaise > 0 ? `${formatFee(m.waitingPaise)} more on its way` : "Nothing on its way" },
            { name: "Left after refunds", value: formatFee(m.netPaise), more: days },
            { name: "Sessions without a payment", value: m.unpaid.length, more: m.unpaid.length > 0 ? "Listed below" : "All are written down" },
          ]}
        />
        <Panel id="chart" title={points(m.points.length, from, to)}>
          <Bars points={m.points} name={`Money left after refunds, ${days}. The payments are listed below.`} />
        </Panel>

        {m.unpaid.length > 0 && (
          <Panel id="unpaid" title="Sessions without a payment" flush>
            <p className="px-5 pb-3 text-muted-foreground">These took place, but no payment is written down. Open one to add it.</p>
            <ul className="max-h-80 divide-y overflow-y-auto border-t">
              {m.unpaid.map((u) => (
                <li key={u.bookingId} className="app-tap grid gap-x-5 px-5 py-2.5 sm:grid-cols-[13rem_1fr_auto] sm:items-center">
                  <span>{dayMonth(indiaDate(u.startsAt))}, {formatTime(u.startsAt)}</span>
                  <PendingLink href={`/coordinator/bookings/${u.bookingId}`} className={`${tapLink} app-open min-h-0! break-words`}>{u.patientName}</PendingLink>
                  <span className="text-sm text-muted-foreground">{u.reference}</span>
                </li>
              ))}
            </ul>
          </Panel>
        )}

        <Panel id="by-therapist" title="By therapist" flush aside={m.therapists.length > 0 && <a className={tapLink} aria-label="Download for Excel, by therapist" href={file("therapists")} download>Download for Excel</a>}>
          {m.therapists.length === 0 ? <p className="border-t px-5 py-6 text-muted-foreground">Nothing in these days</p> : (
            <div className="overflow-x-auto border-t" tabIndex={0} role="group" aria-label="By therapist, table">
              <table className="w-full min-w-[34rem]">
                <thead className="text-sm text-muted-foreground">
                  <tr className="border-b [&>th]:px-2 [&>th]:py-2.5 [&>th:first-child]:pl-5 [&>th:last-child]:pr-5">
                    <th className="text-left">Therapist</th><th className={number}>Took place</th><th className={number}>Did not attend</th><th className={number}>Cancelled</th><th className={number}>To come</th><th className={number}>Money</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {m.therapists.map((t) => (
                    <tr key={t.id} className="[&>*]:px-2 [&>*]:py-2.5 [&>*:first-child]:pl-5 [&>*:last-child]:pr-5">
                      <th scope="row" className="text-left"><PendingLink href={`/coordinator/therapists/${t.id}`} className="hover:underline">{t.name}</PendingLink></th>
                      <td className={number}>{t.completed}</td><td className={number}>{t.missed}</td><td className={number}>{t.cancelled}</td><td className={number}>{t.toCome}</td>
                      <td className={`${number} font-bold`}>{formatFee(t.netPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel id="payments" title="Every payment" flush aside={m.rows.length > 0 && <a className={tapLink} aria-label="Download for Excel, every payment" href={file("payments")} download>Download for Excel</a>}>
          {m.rows.length === 0 ? <p className="border-t px-5 py-6 text-muted-foreground">No payments in these days</p> : (
            <div className="@container">
              <ul className="divide-y border-t">
                {m.rows.slice(0, ROWS).map((r) => (
                  <li key={r.id} className="app-tap grid grid-cols-[1fr_auto] gap-x-4 px-5 py-2.5 @3xl:grid-cols-[5.5rem_1.3fr_1.2fr_10rem_9rem] @3xl:items-center">
                    <span className="text-muted-foreground @max-3xl:order-3">{dayMonth(r.date)}</span>
                    <span className="min-w-0">
                      <PendingLink href={`/coordinator/bookings/${r.bookingId}`} className={`${tapLink} app-open min-h-0! break-words`}>{r.patientName}</PendingLink>
                    </span>
                    <span className="break-words @max-3xl:hidden">{r.therapistName}</span>
                    <span className="text-muted-foreground @max-3xl:order-4 @max-3xl:text-right @max-3xl:text-sm">{r.kind === "received" ? way(r) : WHAT[r.kind]}</span>
                    <span className={`${number} font-bold`}>{r.kind === "received" ? "" : "−"}{formatFee(r.amountPaise)}</span>
                  </li>
                ))}
              </ul>
              {m.rows.length > ROWS && <p className="border-t px-5 py-3 text-muted-foreground">The newest {ROWS} of {m.rows.length}. The download has all of them.</p>}
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}

function points(count: number, from: string, to: string) {
  return daysBetween(from, to) + 1 === count ? "Money each day, after refunds" : "Money each month, after refunds";
}
