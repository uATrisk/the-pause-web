"use client";

import { useClinic } from "./ClinicProvider";
import { textLink } from "./styles";

export function CallClinic({ before = "Call us on" }: { before?: string }) {
  const { phoneHref, phoneDisplay } = useClinic();
  return <>{before} <a className={`${textLink} whitespace-nowrap`} href={phoneHref}>{phoneDisplay}</a></>;
}
