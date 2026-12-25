import {
  CLINIC_ADDRESS_PARTS, CLINIC_MAPS_HREF, CLINIC_PHONE_HREF, siteContent,
} from "@/content/site";
import type { ClinicDto, ClinicFacts } from "./contracts";
import { CHANGE_CUTOFF_HOURS, MAX_RESCHEDULES } from "./policy";

const said = (fact: (typeof siteContent.policies)["paymentMethods"]) => (fact.status === "confirmed" ? fact.value : "");

/** The facts until the admin changes them on the Settings page. */
export const FIRST_FACTS: ClinicFacts = {
  street: CLINIC_ADDRESS_PARTS.street,
  city: CLINIC_ADDRESS_PARTS.city,
  state: CLINIC_ADDRESS_PARTS.state,
  postcode: CLINIC_ADDRESS_PARTS.postcode,
  mapsLink: CLINIC_MAPS_HREF,
  phone: CLINIC_PHONE_HREF.replace("tel:", ""),
  hours: said(siteContent.clinic.eveningHours),
  paymentMethods: said(siteContent.policies.paymentMethods),
  changeHours: CHANGE_CUTOFF_HOURS,
  maxMoves: MAX_RESCHEDULES,
  ownWords: true,
};

export function clinicOf(saved: Partial<ClinicFacts> = {}): ClinicDto {
  const facts = { ...FIRST_FACTS, ...saved };
  const digits = facts.phone.replace(/\D/g, "").slice(-10);
  return {
    ...facts,
    address: `${facts.street}, ${facts.city}, ${facts.state} ${facts.postcode}`,
    phoneDisplay: `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`,
    phoneHref: `tel:+91${digits}`,
    whatsapp: `91${digits}`,
    ruleConfirmed: saved.changeHours !== undefined,
  };
}

/** "24 hours", "2 days". Half days stay in hours. */
export function hoursInWords(hours: number) {
  if (hours >= 48 && hours % 24 === 0) return `${hours / 24} days`;
  return hours === 1 ? "1 hour" : `${hours} hours`;
}

/** The rule in one sentence, the same everywhere. */
export function changeRule({ changeHours }: Pick<ClinicFacts, "changeHours">) {
  return changeHours === 0
    ? "Free to change or cancel until your session starts."
    : `Free to change or cancel until ${hoursInWords(changeHours)} before.`;
}
