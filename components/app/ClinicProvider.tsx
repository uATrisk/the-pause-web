"use client";

import { createContext, useContext, type ReactNode } from "react";
import { clinicOf } from "@/lib/clinic";
import type { ClinicDto } from "@/lib/contracts";

/** Outside a provider, such as on an error page, the fixed facts stand in. */
const Clinic = createContext<ClinicDto>(clinicOf());

/** The address, phone number and rules from the admin's Settings, for every screen inside. */
export function ClinicProvider({ clinic, children }: { clinic: ClinicDto; children: ReactNode }) {
  return <Clinic value={clinic}>{children}</Clinic>;
}

export const useClinic = () => useContext(Clinic);
