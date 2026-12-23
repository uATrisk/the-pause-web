# The Pause

Website and booking platform for The Pause, a mental health clinic in Dwarka, Delhi.

## Running locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` for the public site and `http://localhost:3000/book` for the booking app.

## Scripts

- `npm run dev` — start the development server
- `npm run build` — build for production
- `npm run start` — run the production build
- `npm run lint` — run ESLint (`docs/` excluded)
- `npm run typecheck` — generate route types and run TypeScript type checking
- `npm run test:e2e` — run Playwright end-to-end tests against the production build
- `npm run check` — run lint, typecheck, build, and end-to-end tests in sequence

## Environment

Copy `.env.example` to `.env.local` if you need to override defaults. Search engine indexing is disabled unless `SITE_INDEXABLE` is set to exactly `true`.
