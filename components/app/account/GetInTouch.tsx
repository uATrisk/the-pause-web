"use client";

import { useClinic } from "../ClinicProvider";
import { LineIcon } from "../LineIcon";
import { outlineButton, primaryButton } from "../styles";
import { RowArrow } from "./DayRow";
import { OpenDialog } from "./OpenDialog";

/** Every way to reach the clinic, one tap away. */
export function GetInTouch() {
  const { phoneHref, phoneDisplay, whatsapp, mapsLink, address } = useClinic();
  return (
    <OpenDialog title="Get in touch" button={<><LineIcon name="call" />Get in touch<RowArrow /></>}>
      <div className="flex flex-wrap gap-3">
        <a href={phoneHref} className={primaryButton}>Call {phoneDisplay}</a>
        <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className={outlineButton}>WhatsApp</a>
        <a href={mapsLink} target="_blank" rel="noopener noreferrer" className={outlineButton}>Find the clinic</a>
      </div>
      <p className="mt-5 text-muted-foreground">{address}</p>
    </OpenDialog>
  );
}
