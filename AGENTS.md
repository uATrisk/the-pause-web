<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->


# The Pause: project rules

## Product
- Website and booking platform for The Pause, a mental health clinic in Dwarka, Delhi.
- Requirements: `docs/product-brief.md`. Approved homepage design: `docs/design/homepage/`. Colours, fonts, photos and icons: `docs/design/assets/`. Everything in `docs/design/` is read-only.
- Release 1 covers adult individual therapy and work-stress sessions, for patients located in India.
- Never invent clinicians, qualifications, prices, reviews, statistics, opening hours or medical claims. If a fact is missing, use a clearly marked placeholder and list it in your report.
- Never describe the service as 24/7, instant or emergency care.

## Stack (decided, do not swap)
- Next.js 16 App Router, TypeScript strict, npm.
- Public pages in app/(site): the homepage's own CSS, no Tailwind. Booking and staff screens in app/(app): Tailwind CSS and shadcn/ui.
- Added in later steps: Neon Postgres (Singapore) with Drizzle and `pg`, Better Auth (patients log in with a one-time email code), Razorpay, Resend, Vitest.
- Hosting: Vercel, functions in Singapore (`sin1`).

## Structure
- `app/(site)` and `app/(app)` each have their own root layout, so their styles never mix. There is no `app/layout.tsx`.
- Public page content: content/site.ts. Real therapists, session lengths and fees come from the admin page (server/site-content.ts).
- The public pages are the same file for everyone. Their header asks /api/me who is logged in (components/account).
- Who may do what: server/viewer.ts. One login can open several areas, and has only the rights of the area it is in.
- What makes phones feel like an app is in components/phone: the bottom bar, pop-ups that slide up (useSheet), the outline while a page loads (wait.ts) and phone.css. public/sw.js only shows public/offline.html without internet. It must never keep a page or an answer.
- node scripts/make-phone-files.mjs makes offline.html, the home screen icons and the smaller phone pictures.
- Use Server Components by default. Add client code only where interaction needs it.
- Money is stored as whole paise. Times are stored in UTC and shown in Asia/Kolkata.

## Privacy and security
- Use made-up data only. Never put real patient details in code, tests, logs or the database.
- Check permissions on the server for every request. Hiding a button is not security.
- Never put health information in URLs, logs, emails, page titles, payment descriptions or error messages.
- No analytics, ad pixels, session recording or third-party scripts unless I ask for them.
- Secrets live only in `.env.local`. List each variable name, without its value, in `.env.example`.
- Validate all input on the server.

## Working method
- Read the docs in `node_modules/next/dist/docs/` before using a Next.js feature.
- Do only the step asked for. Do not add packages, pages or features beyond it. Explain any package you add.
- Never weaken, skip or delete a test to make it pass.
- Before saying a step is done, run `npm run check` and look at the result in the browser.
- Report failures and unfinished work plainly.
- Do not deploy, push, or delete anything outside this folder unless I ask.
