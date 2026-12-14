# Job Match Center

Paste a job posting, and the app scores every resume version you choose against it —
a 0–100 score, an Apply / Consider / Skip verdict, a requirement checklist,
strengths to emphasize, gaps to fix, and suggested bullet rewrites. Track each
job through a pipeline, compare resume versions side by side, and review
interview insights on the dashboard. Scoring is deterministic (computed from
the AI's requirement checklist, never from the AI directly), so the same
checklist always produces the same score. Single-user app, no login. Final
project for ISBA 2438.

## Intended users and use cases

Built for one person: a job seeker managing several resume versions (for
example a Data Analyst track and a Product Analyst track) while applying to
many roles.

- **Pick the right resume per job** — before applying, see which track scores
  highest against a specific posting and what to emphasize in the
  application.
- **Decide where to spend effort** — the verdict and gap list separate roles
  worth applying to from roles that need a different resume or no application
  at all.
- **Close the loop** — a re-written or newly targeted resume can be re-analyzed
  against the same posting to see whether the score moves.
- **Keep an honest pipeline** — statuses, applied dates, notes, and the CSV
  export make the search reviewable week to week.

## Features

- **Add job** — paste a description or let the app read one from a link
  (company/role/location pulled from schema.org JobPosting JSON-LD or
  og:site_name when available)
- **Pickable resumes** — every analysis runs against the resume versions you
  check (all checked by default), on both the add-job form and the job page
- **Analyze** — selected resumes are compared one after another; Gemini runs
  with up to 3 retries (increasing waits) on rate limits, server errors,
  timeouts, or unusable responses, and only then falls back to keyword
  matching with a plain-words reason in the result note
- **Edit & maintain** — fix company, role title, location, link, or
  description later; editing the description flags the stale scores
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

## Workflow A: add a job from a link or pasted description

1. Go to **Jobs → Add & analyze** (or Jobs → "Add your first job").
2. Optional: paste a posting URL and click **Read from link** — the app fills
   description, role title, company, and location when the page exposes them
   (JSON-LD `JobPosting`, then `og:site_name`); it tells you when it couldn't.
3. Fill **Company**, **Role title**, and **Job description** (required —
   missing fields are flagged and focused). Location, link, and notes are
   optional. Company suggestions come from companies you already added.
4. In **Resumes to analyze**, check the versions to compare (all are checked
   by default; at least one is required).
5. Click **Add & analyze**. The banner shows the progress ("Saving the job and
   analyzing against 2 resumes…") — keep the page open; AI runs can take a few
   minutes, especially with retries.
6. You land on the job page: each selected resume gets a match card with the
   score, verdict, checklist, strengths, gaps, fixes, and its run date. When
   keyword matching was used instead of AI, the toast and the card badge say
   why.

## Workflow B: compare, decide, and keep the pipeline current

1. Open a job from the **Jobs** list. **Resume matches** shows each resume's
   latest result with its run date and the change versus its previous run —
   including resumes that were not part of the newest run. The best fit is
   called out under the cards.
2. Click **Re-analyze** (with any subset of resumes checked) after improving a
   resume or editing the job; every run is appended to **Score history**.
3. If you edited the job's description, a banner reminds you:
   "Description changed. Re-analyze to update the scores."
4. Use **Edit** to fix company, role title, location, link, or description —
   same validation as the add form; typing an existing company name reuses it,
   and a company left without jobs is cleaned up.
5. Update the **status** select as you progress (Saved → Ready to apply →
   Applied → Interview → Offer / Rejected). Moving to an applied status
   auto-fills the applied date and, if unset, the best-scoring resume.
6. Save **Notes** for anything worth remembering.
7. **Delete** removes the job together with its saved analyses (a company with
   no jobs left is removed too).
8. Everything is reflected immediately: the **Dashboard** tiles and charts, and
   the **Export all jobs** / **Export ready-to-apply** CSV downloads (open a
   job in Excel/Sheets; ready-to-apply warns instead of exporting an empty
   file when nothing qualifies).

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

## Architecture

**The problem:** a job seeker has several resume versions and many job
postings; deciding which resume to send, tracking which jobs were analyzed and
applied to, and keeping those results comparable over time is manual and
error-prone. The app turns one (job description × resume version) pair into a
deterministic, repeatable match analysis and stores every run.

**Components and responsibilities:**

- **Pages (React client components)** — thin views: jobs list, add job, job
  detail, resumes, dashboard. They fetch JSON from the API routes, render
  forms/charts, and keep no business logic beyond UI state and validation
  messaging.
- **API routes (`src/app/api/**`)** — the only place that talks to the
  database or external services. Each route parses and validates input,
  calls a lib module, and returns JSON errors with plain-words messages.
- **Validation (`src/lib/validation.ts`)** — zod schemas shared by routes;
  same rules on create and edit (required fields, length caps, link format).
- **Scoring (`src/lib/scoring.ts`)** — `computeResult` converts a requirement
  checklist (MET = 1, PARTIAL = 0.5; MUST_HAVE counts double) into the 0–100
  score and the Apply / Consider / Skip verdict (thresholds 75 / 50). Scores
  are never generated by the AI.
- **Match stats (`src/lib/match-stats.ts`)** — latest-run-per-resume helpers
  used by the jobs list, job detail, and export so side-by-side views always
  show each resume's newest result.
- **AI module (`src/lib/ai/`)** — `prompt.ts` builds the system/user prompts,
  `gemini.ts` calls Gemini with a JSON response schema, per-request timeout,
  and up to 3 retries with increasing waits on rate limits, server errors,
  timeouts, and cut-off/invalid responses; `index.ts` dispatches and falls
  back to `keywordFallback` only after retries are exhausted (or no key is
  set), exposing the plain-words reason.
- **Link reader (`src/lib/fetch-job.ts`)** — fetches a posting URL server-side
  (no browser CORS issues), extracts main text and metadata; soft-fails with
  a message instead of erroring.
- **CSV export (`src/lib/csv.ts` + `/api/jobs/export`)** — RFC 4180 escaping,
  optional status filter, download headers.
- **Prisma + PostgreSQL** — Prisma 7 client generated to
  `src/generated/prisma` and configured with the `@prisma/adapter-pg` driver;
  PostgreSQL runs in Docker. Migrations in `prisma/migrations`; seeding is
  guarded and never blocks startup.
- **Docker Compose** — two services: `db` (Postgres + volume) and the app
  image (multi-stage build). The app container runs `migrate deploy` and a
  guarded seed before serving.

**The four models and how they relate:**

- `Company` 1—N `JobPosting` — joined by `companyId`; `nameKey` (unique,
  lowercased name) deduplicates companies; when a rename re-points a job and
  the old company has no jobs left, it is deleted.
- `ResumeVersion` 1—N `MatchAnalysis` and `JobPosting` 1—N `MatchAnalysis` —
  one row per (job, resume, run), cascade-deleted with either side; each row
  keeps the checklist JSON, the deterministic score/verdict, whether AI or
  keywords produced it and which model, and `resumeUpdatedAt` (the resume's
  timestamp at analysis time, so stale results are detectable).
- `ResumeVersion` N—M `JobPosting` via `appliedResumeId` (nullable FK on the
  job) — records which resume was actually sent; set automatically to the
  best-scoring resume when a job moves to an applied status.

**Data flow of one click ("Re-analyze"):** the job page POSTs
`{ resumeIds }` → the route validates (400 "Pick at least one resume.", 404
"Resume not found.") → loads the job and the selected resumes from PostgreSQL
through Prisma → for each resume, in order: build prompt → call Gemini
(retrying as needed) → zod-validate the JSON → `computeResult` derives
score/verdict → rows are inserted in one transaction and the job summary is
set → the response reports how many analyses were created → the page refetches
`GET /api/jobs/[id]`, and Prisma's queries rebuild the side-by-side cards and
history from the database.

## Diagrams

System architecture (generated from the actual routes and modules):

```mermaid
flowchart LR
    subgraph client["Browser"]
        UI["Client pages & components<br/>(jobs, add job, job detail, resumes, dashboard)"]
    end

    subgraph next["Next.js server (App Router)"]
        Routes["API routes<br/>/api/jobs · /api/jobs/[id] · /api/jobs/[id]/analyze<br/>/api/jobs/read-link · /api/jobs/export<br/>/api/resumes · /api/companies · /api/dashboard"]
        Validation["zod schemas<br/>validation.ts"]
        AIModule["ai module<br/>prompt → Gemini client (retries)<br/>→ keyword fallback"]
        Scoring["scoring.ts + match-stats.ts<br/>(deterministic score & verdict)"]
        Reader["fetch-job.ts<br/>(link reader)"]
        Csv["csv.ts + export builder"]
        Prisma["Prisma client<br/>(driver adapter @prisma/adapter-pg)"]
    end

    PG[("PostgreSQL<br/>(Docker volume)")]
    Gemini["Gemini API<br/>generativelanguage.googleapis.com"]
    Target["Job posting page<br/>(external site)"]

    UI -- "fetch JSON" --> Routes
    Routes --> Validation
    Routes --> Reader -- "GET posting URL" --> Target
    Routes --> AIModule
    Routes --> Scoring
    Routes --> Csv
    Routes --> Prisma
    Prisma --> PG
    AIModule -- "generateContent<br/>up to 3 retries" --> Gemini
    AIModule -- "fallback: checklist only" --> Scoring
```

Entity-relationship diagram (generated from `prisma/schema.prisma`):

```mermaid
erDiagram
    COMPANY ||--o{ JOB_POSTING : "companyId"
    RESUME_VERSION |o--o{ JOB_POSTING : "appliedResumeId"
    JOB_POSTING ||--o{ MATCH_ANALYSIS : "jobId (cascade)"
    RESUME_VERSION ||--o{ MATCH_ANALYSIS : "resumeId (cascade)"

    COMPANY {
        int    id PK
        string name
        string nameKey UK "lowercased, dedupes companies"
        string industry
        string location
    }
    JOB_POSTING {
        int     id PK
        int     companyId FK
        string  roleTitle
        string  link "optional, http(s)"
        string  location "optional"
        string  description
        string  aiSummary "first AI summary"
        enum    status "SAVED…REJECTED"
        datetime appliedDate "nullable"
        int     appliedResumeId FK "nullable"
        string  notes "nullable"
    }
    RESUME_VERSION {
        int      id PK
        string   trackName UK
        string   resumeText
        string   keywords "array of strings"
    }
    MATCH_ANALYSIS {
        int      id PK
        int      jobId FK
        int      resumeId FK
        json     checklist "requirement, importance, status, evidence"
        json     strengths
        json     gaps
        json     fixes
        int      score "0-100, from checklist"
        enum     verdict "APPLY / CONSIDER / SKIP"
        enum     source "AI / KEYWORD"
        string   model "gemini model or 'keyword'"
        datetime resumeUpdatedAt "resume version at run time"
        datetime createdAt "run time"
    }
```

Cardinalities: one company has many jobs; one resume can be the applied resume
for many jobs (or none); every analysis row belongs to exactly one
(job, resume) pair and keeps a snapshot of the resume's `updatedAt`; deleting
a job or resume cascades to its analysis rows.

## Tests

```bash
npm test             # scoring parity, AI dispatch, link reader, CSV escaping
npm run lint
npm run build
```

## Tech stack

Next.js 16 (App Router, TypeScript) · Prisma 7 + PostgreSQL · Tailwind CSS 4 ·
Recharts · Docker Compose · Gemini (server-side, env-configured)
