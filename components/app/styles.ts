/** Class names shared by the booking, account and staff screens. They match the public pages.
    On a phone: a button fills the width (`inRow` where it stands beside something), the way back is above the title
    (BackLink), and whatever opens a page is a row with an arrow (`app-list`, `app-tap` and `app-rows` in app.css). */
const button =
  "app-button inline-flex min-h-12 max-sm:w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 py-2.5 text-center leading-tight font-bold transition-[color,background-color,border-color,transform] duration-200 active:scale-[0.98] disabled:cursor-default disabled:opacity-60 disabled:active:scale-100 aria-disabled:cursor-default aria-disabled:opacity-60";

export const primaryButton = `${button} app-navy text-[#fffefa] hover:not-disabled:bg-[#234d79] hover:not-disabled:bg-none`;
export const outlineButton = `${button} border border-primary text-primary hover:not-disabled:bg-primary hover:not-disabled:text-primary-foreground`;
/** For a button that shares its line on a phone too. */
export const inRow = "max-sm:w-auto!";
export const quietButton =
  "app-link inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-bold underline decoration-1 underline-offset-4 hover:text-accent disabled:cursor-default disabled:no-underline disabled:opacity-70 disabled:hover:text-inherit";
export const textLink = "app-link font-bold text-foreground underline decoration-1 underline-offset-4 hover:text-accent";
/** A link that is easy to hit with a thumb. */
export const tapLink = `${textLink} relative inline-flex min-h-11 items-center`;

export const field =
  "block min-h-12 w-full rounded-xl border border-[#7d8fa0] bg-white px-3.5 py-2 text-base text-foreground aria-invalid:border-destructive";
export const label = "mb-1.5 block font-bold";
/** The heading above one day or one person in a list. */
export const bar = "border-line text-xl max-sm:pb-2.5 sm:border-b sm:pb-1.5";
export const panel = "rounded-3xl bg-secondary px-5 py-6 sm:p-7";
/** Page width: one narrow column for patients, a wide one for staff that starts below their logo. */
export const narrow = "mx-auto max-w-[42.5rem] px-5";
export const wide = "desk-page";
