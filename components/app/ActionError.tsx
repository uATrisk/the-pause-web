import type { ActionResult } from "@/lib/contracts";
import { Notice } from "./Notice";
import { textLink } from "./styles";

export type Failure = Extract<ActionResult<never>, { ok: false }>["error"];

/** Shows why an action failed, in words that fit the screen when `wording` has them. `form` is about the whole form, not one box. */
export function ActionError({ error, wording }: { error: Failure | null; wording?: Partial<Record<Failure["code"], string>> }) {
  if (!error) return null;
  return (
    <Notice tone="error">
      {wording?.[error.code] ?? error.fields?.form ?? error.message}{" "}
      {error.code === "NOT_SIGNED_IN" && <a className={textLink} href="/login">Log in again</a>}
    </Notice>
  );
}
