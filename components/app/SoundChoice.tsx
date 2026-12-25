"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatPlace } from "@/lib/format";
import { setAudioOnlyForPatient } from "@/server/actions/coordinator";
import { setAudioOnly } from "@/server/actions/patient";
import { ActionError, type Failure } from "./ActionError";
import { quietButton } from "./styles";
import { useAction } from "./useAction";

/** "Online, video" or "Online, audio only", with one tap to change it. `staff` changes it for a patient. */
export function SoundChoice({ bookingId, audioOnly, staff = false }: { bookingId: string; audioOnly: boolean; staff?: boolean }) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [error, setError] = useState<Failure | null>(null);

  async function change() {
    setError(null);
    const result = await run(() => (staff ? setAudioOnlyForPatient : setAudioOnly)({ bookingId, audioOnly: !audioOnly }));
    if (!result) return;
    if (result.ok) router.refresh();
    else setError(result.error);
  }

  return (
    <span className="flex flex-wrap items-center gap-x-4 sm:justify-end">
      <span role="status">{formatPlace({ format: "online", audioOnly })}</span>
      <button type="button" className={`${quietButton} -mb-3 text-left text-foreground min-[390px]:-mt-3`} disabled={pending} onClick={change}>
        {pending ? "Changing…" : audioOnly ? "Change to video" : "Change to audio only"}
      </button>
      {error && <span className="mt-3 basis-full text-left"><ActionError error={error} /></span>}
    </span>
  );
}
