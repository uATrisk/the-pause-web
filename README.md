# The Pause

Website and booking platform for The Pause, a mental health clinic in Dwarka, Delhi.

## Running locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` for the public site and `http://localhost:3000/book` for the booking app.

Everyone logs in at `/login` with an email code. Without a Resend key, codes print in the terminal. Patients go to `/account`, therapists to `/clinician` (or `/therapist`) and the admin to `/coordinator` (or `/admin`). In the code the admin is called `coordinator`. After `npm run db:seed`, the test staff logins are `coordinator@example.com` and `clinician@example.com`.

## The admin

`npm run staff:add -- <email> coordinator` makes someone the admin, once. After that everything happens on the website, from any device: add a therapist, change the profile, photo and fees, put them on the website or take them off, add times, and choose which email opens a therapist's schedule. An admin can also book as a patient, and be a therapist, with the same login. "Admin" at the top of the page changes between those areas.

The admin area also has the patients, the money (with downloads for Excel), a record of who changed or opened what, and the clinic's settings: address, phone, opening hours, ways to pay, the rule for changing and cancelling, and the topics. What is saved under Settings is on the website at once; until then the website uses `content/site.ts`. Therapists change their own profile at `/clinician/profile`, and the admin approves it on the therapist's page. What patients write in their own words is read only by their therapist (`booking_words`).

- A new therapist is hidden until the admin puts them on the website. Our team, Services and Fees then show their facts in place of the placeholders.
- Test profiles leave the website as soon as a real therapist is on it.
- To book for someone who called or sent a message, tap an open time, then "Book it for a patient". They can log in with the email you type. Nothing is paid online.
- Therapists and the admin can both add the private link of an online session.
- `npm run db:seed` refuses to add test data once a real therapist is in the database.
- The admin sees every therapist's week with open and booked times. A therapist sees and changes only their own, under "My times".

## Scripts

- `npm run dev` — start the development server
- `npm run build` — build for production
- `npm run start` — run the production build
- `npm run lint` — run ESLint (`docs/` excluded)
- `npm run typecheck` — generate route types and run TypeScript type checking
- `npm run test:unit` — run the fast tests
- `npm run staff:add -- <email> coordinator` — make someone the admin
- `npm run staff:add -- <email> clinician <therapist-slug>` — give a therapist a login
- `npm run test:e2e` — run Playwright end-to-end tests against the last production build
- `npm run test:clean` — remove what older browser tests left in the website's database
- `npm run check` — run lint, typecheck, build, unit and end-to-end tests in sequence

`check` and `test:e2e` make and use their own database, `pause_tests`, on the same server. The website's database is never touched by a test.

## Environment

Copy `.env.example` to `.env.local` if you need to override defaults. Search engine indexing is disabled unless `SITE_INDEXABLE` is set to exactly `true`. The build refuses that value while `content/site.ts` still has unconfirmed facts, or while no real therapist is on the website.

What search engines and AI tools read is in `lib/seo.ts`: page titles, descriptions, the shared picture, clinic facts, `/sitemap.xml`, `/robots.txt` and `/llms.txt`. It uses only confirmed facts, and full addresses come from `BETTER_AUTH_URL`. Booking, login, account and staff pages stay out of search even after launch.

Two values are fixed when the site is built, so rebuild after changing them:

- `NEXT_PUBLIC_BOOKING_OPEN=true` shows "Book on this website" and "Log in", and opens `/book`. The browser tests need it.
- `NEXT_PUBLIC_ONLINE_OPEN=true` makes Services and Fees say sessions are also online. `ONLINE_BOOKING_ENABLED=true` is what lets people book online sessions.

`PAYMENTS_MODE=demo` is for an online test site: payments are pretend and every booking screen says so. It refuses to run with `PAYMENTS_LIVE=true` or `SITE_INDEXABLE=true`. Remove it once the clinic's Razorpay keys are in place.

## Hosting on Netlify

Netlify does not set `VERCEL`, so set `HOSTED=true` and `BETTER_AUTH_URL` to the live site address in its environment settings. Never set `PAYMENTS_MODE=mock` there (the app refuses it when `HOSTED=true`). `vercel.json` is not used on Netlify, so the daily job (`/api/cron/daily`) is not yet scheduled there.
