# The Pause

Website and booking platform for The Pause, a mental health clinic in Dwarka, Delhi.

## Running locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` for the public site and `http://localhost:3000/book` for the booking app.

Everyone logs in at `/login` with an email code. Without a Resend key, codes print in the terminal. Patients go to `/account`, the coordinator (the owner) to `/coordinator` and therapists to `/clinician`. After `npm run db:seed`, the test staff logins are `coordinator@example.com` and `clinician@example.com`.

## Scripts

- `npm run dev` — start the development server
- `npm run build` — build for production
- `npm run start` — run the production build
- `npm run lint` — run ESLint (`docs/` excluded)
- `npm run typecheck` — generate route types and run TypeScript type checking
- `npm run test:unit` — run the fast tests
- `npm run staff:add -- <email> coordinator` — give the owner or reception a login
- `npm run staff:add -- <email> clinician <therapist-slug>` — give a therapist a login
- `npm run test:e2e` — run Playwright end-to-end tests against the production build
- `npm run check` — run lint, typecheck, build, and end-to-end tests in sequence

## Environment

Copy `.env.example` to `.env.local` if you need to override defaults. Search engine indexing is disabled unless `SITE_INDEXABLE` is set to exactly `true`. The build refuses that value while `content/site.ts` still has unconfirmed facts.

What search engines and AI tools read is in `lib/seo.ts`: page titles, descriptions, the shared picture, clinic facts, `/sitemap.xml`, `/robots.txt` and `/llms.txt`. It uses only confirmed facts, and full addresses come from `BETTER_AUTH_URL`. Booking, login, account and staff pages stay out of search even after launch.

Two values are fixed when the site is built, so rebuild after changing them:

- `NEXT_PUBLIC_BOOKING_OPEN=true` shows "Book on this website" and "Log in", and opens `/book`. The browser tests need it.
- `NEXT_PUBLIC_ONLINE_OPEN=true` makes Services and Fees say sessions are also online. `ONLINE_BOOKING_ENABLED=true` is what lets people book online sessions.

`PAYMENTS_MODE=demo` is for an online test site: payments are pretend and every booking screen says so. It refuses to run with `PAYMENTS_LIVE=true` or `SITE_INDEXABLE=true`. Remove it once the clinic's Razorpay keys are in place.
