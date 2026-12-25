"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { changePatient } from "@/server/actions/coordinator";
import { ActionError, type Failure } from "../ActionError";
import { Dialog } from "../Dialog";
import { FieldError } from "../Notice";
import { field, inRow, label, outlineButton, primaryButton } from "../styles";
import { useAction } from "../useAction";

/** For a wrong number or a spelling mistake. The email is the patient's login, so it stays theirs. */
export function ChangePatient({ id, name, phone }: { id: string; name: string; phone: string }) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState(name);
  const [mobile, setMobile] = useState(phone);
  const [error, setError] = useState<Failure | null>(null);

  function start() {
    setFullName(name);
    setMobile(phone);
    setError(null);
    setOpen(true);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const result = await run(() => changePatient({ id, details: { fullName, phone: mobile } }));
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button type="button" className={`${outlineButton} ${inRow}`} onClick={start}>Change details</button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Change details" busy={pending}>
        <form onSubmit={save} noValidate className="space-y-4">
          <div>
            <label className={label} htmlFor="patient-name">Name</label>
            <input id="patient-name" className={field} autoComplete="off" maxLength={100} value={fullName} onChange={(e) => setFullName(e.target.value)}
              aria-invalid={Boolean(error?.fields?.fullName)} aria-describedby="patient-name-error" />
            <FieldError id="patient-name-error">{error?.fields?.fullName}</FieldError>
          </div>
          <div>
            <label className={label} htmlFor="patient-phone">Mobile number</label>
            <input id="patient-phone" type="tel" className={field} autoComplete="off" maxLength={20} value={mobile} onChange={(e) => setMobile(e.target.value)}
              aria-invalid={Boolean(error?.fields?.phone)} aria-describedby="patient-phone-error" />
            <FieldError id="patient-phone-error">{error?.fields?.phone}</FieldError>
          </div>
          <p className="text-sm text-muted-foreground">Only the patient can change their email, because they log in with it.</p>
          {!error?.fields && <ActionError error={error} />}
          <button className={primaryButton} disabled={pending}>{pending ? "Saving…" : "Save"}</button>
        </form>
      </Dialog>
    </>
  );
}
