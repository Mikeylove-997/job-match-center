# Job Match Center

Paste a job posting, and the app scores every resume version you have against it —
a 0–100 score, an Apply / Consider / Skip verdict, a requirement checklist,
strengths to emphasize, gaps to fix, and suggested bullet rewrites. Track each
job through a pipeline (Saved → Ready to apply → Applied → Interviewing →
Offer → Rejected), see which resume performs best per job, and review interview
insights on the dashboard. Scoring is deterministic (computed from the AI's
requirement checklist, never from the AI directly), so the same checklist always
produces the same score. Single-user app, no login. Final project for ISBA 2438.

## Features

- **Add job** — paste a description or let the app read one from a link
  (company/role/location pulled from schema.org JobPosting JSON-LD or
  og:site_name when available)
- **Analyze** — every saved resume version is compared in one click; results
  come from Gemini (falls back to keyword matching when no API key is set or
  the AI errors)
- **Dashboard** — pipeline counts, average scores by resume, weekly analysis
  activity, most common gaps across jobs, recent runs
- **CSV export** — all jobs or ready-to-apply only (ready-to-apply shows a
  message instead of an empty file)

## Requirements

- Node.js 22+
- Docker (for the PostgreSQL database)

## Two ways to run

### Dev mode — hot reload, use while building

The database runs in Docker; the Next.js app runs on your host so code changes
show up immediately.

```bash
npm install          # also runs `prisma generate` via postinstall
npm run db:up        # start Postgres in Docker (persistent volume)
cp .env.example .env # first time only; DATABASE_URL points at localhost:5432
npm run db:migrate   # apply migrations
npm run dev          # http://localhost:3000
```

Seed (only seeds when the database is empty; reseed with `--force`):

```bash
npm run db:seed                    # seeds an empty database
npx tsx prisma/seed.ts --force     # wipe and reseed
npm run db:reset                   # drop + re-migrate + seed from scratch
```

### Docker mode — full setup a grader would run

Builds the production image (multi-stage Dockerfile) and runs everything in
Docker. On startup the app container applies migrations (`prisma migrate deploy`)
and seeds when the database is empty; a seed failure never blocks startup.

```bash
npm run docker:up    # = docker compose up --build -d → http://localhost:3000
npm run docker:logs  # follow app logs
npm run docker:down  # stop; add -v to also wipe the database volume
```

Note: `docker compose up --build` rebuilds the image — run it after pulling code
changes; an up-and-running container from an old build serves old code.

## Environment variables

Copy `.env.example` to `.env` (gitignored). Values:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `GEMINI_API_KEY` | Gemini API key — server-side only, never exposed to the browser; leave empty for keyword-only matching |
| `GEMINI_MODEL` | Optional Gemini model override (defaults to `gemini-4-hydrogen`) |

## Private resume seed data

The seed script uses `prisma/seed-data/resumes.private.json` (gitignored) if it
exists — put your real resume text there. It falls back to the committed
`resumes.sample.json` placeholder data and logs which file it used. No personal
contact details are stored in this repository.

## Tests

```bash
npm test             # scoring parity, AI dispatch, link reader, CSV escaping
npm run lint
npm run build
```

## Tech stack

Next.js 16 (App Router, TypeScript) · Prisma 7 + PostgreSQL · Tailwind CSS 4 ·
Recharts · Docker Compose · Gemini (server-side, env-configured)
