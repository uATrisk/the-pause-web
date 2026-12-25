"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { formatPhone } from "@/lib/format";
import { saveMyDetails } from "@/server/actions/patient";
import { ActionError, type Failure } from "../ActionError";
import { Dialog } from "../Dialog";
import { FieldError, Notice } from "../Notice";
import { field, label, outlineButton, primaryButton, quietButton } from "../styles";
import { useAction } from "../useAction";

interface ProfileCardProps { fullName: string | null; phone: string | null; email: string }

/** Who the person is to the clinic, and the one place to change it. */
export function ProfileCard({ fullName, phone, email }: ProfileCardProps) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [typed, setTyped] = useState({ fullName: "", phone: "" });
  const [error, setError] = useState<Failure | null>(null);

  function edit() {
    setTyped({ fullName: fullName ?? "", phone: phone ? formatPhone(phone) : "" });
    setError(null);
    setSaved(false);
    setOpen(true);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const result = await run(() => saveMyDetails(typed));
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setOpen(false);
    setSaved(true);
    router.refresh();
  }

  const input = (name: "fullName" | "phone", title: string, autoComplete: string) => (
    <div>
      <label className={label} htmlFor={`my-${name}`}>{title}</label>
      <input
        id={`my-${name}`} type={name === "phone" ? "tel" : "text"} autoComplete={autoComplete} maxLength={name === "phone" ? 20 : 100} className={field}
        value={typed[name]} onChange={(e) => setTyped({ ...typed, [name]: e.target.value })}
        aria-invalid={Boolean(error?.fields?.[name])} aria-describedby={`my-${name}-error`}
      />
      <FieldError id={`my-${name}-error`}>{error?.fields?.[name]}</FieldError>
    </div>
  );

  return (
    <section aria-labelledby="my-details">
      <div className="mb-1.5 flex items-center justify-between gap-4">
        <h2 id="my-details" className="text-2xl">My details</h2>
        <button type="button" className={`${quietButton} shrink-0`} onClick={edit}>{fullName ? "Edit" : "Add my name"}<span className="sr-only">{fullName && " my details"}</span></button>
      </div>
      <dl className="divide-y rounded-2xl border border-line bg-white px-4">
        {([["Name", fullName], ["Mobile", phone && formatPhone(phone)], ["Email", email]] as const).map(([name, value]) => value && (
          <div key={name} className="grid grid-cols-[4.75rem_minmax(0,1fr)] gap-x-3 py-3 leading-snug">
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="font-bold wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      {saved && <div className="mt-3"><Notice tone="success">Saved.</Notice></div>}
      <Dialog open={open} onClose={() => setOpen(false)} title="My details" busy={pending}>
        <form onSubmit={save} noValidate className="space-y-4">
          {input("fullName", "Full name", "name")}
          {input("phone", "Mobile number", "tel")}
          <div className="empty:hidden"><ActionError error={error?.fields ? null : error} /></div>
          <div className="flex flex-wrap gap-3 pt-1">
            <button className={primaryButton} disabled={pending}>{pending ? "Saving…" : "Save"}</button>
            <button type="button" className={outlineButton} disabled={pending} onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      </Dialog>
    </section>
  );
}
