/** Class names shared by the booking, account and staff screens. */
const button =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-2 text-center font-bold transition-colors duration-200 disabled:cursor-default disabled:opacity-60 aria-disabled:cursor-default aria-disabled:opacity-60";

export const primaryButton = `${button} bg-primary text-primary-foreground hover:bg-[#1c3a66]`;
export const outlineButton = `${button} border border-primary bg-white text-primary hover:bg-secondary`;
export const dangerButton = `${button} bg-destructive text-destructive-foreground hover:bg-[#862222]`;
export const quietButton =
  "inline-flex min-h-11 cursor-pointer items-center gap-1 font-bold text-accent underline-offset-4 hover:underline disabled:cursor-default disabled:opacity-60";
export const textLink = "font-bold text-accent underline underline-offset-4 hover:no-underline";

export const field =
  "block min-h-11 w-full rounded-lg border border-[#7d8fa0] bg-white px-3 py-2 text-base text-foreground aria-invalid:border-destructive";
export const label = "mb-1.5 block font-bold";
