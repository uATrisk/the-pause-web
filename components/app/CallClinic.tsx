import { CLINIC_PHONE_DISPLAY, CLINIC_PHONE_HREF } from "@/content/site";
import { textLink } from "./styles";

export function CallClinic({ before = "Call us on" }: { before?: string }) {
  return <>{before} <a className={`${textLink} whitespace-nowrap`} href={CLINIC_PHONE_HREF}>{CLINIC_PHONE_DISPLAY}</a></>;
}
