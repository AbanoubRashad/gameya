# جمعية · Gameya

> **Demo only.** This is a portfolio project. No real money is collected, lent or paid out, no real IDs are uploaded, and no real SMS is sent. Every payment, payout, card and KYC check goes through mock adapters. Fee and discount percentages are demo values.

A digital version of the Egyptian money circle (جمعية): pick the payout amount, the duration and **the month you get paid**. Early turns pay a small fee, middle turns are free, late turns get a discount — and the payout is guaranteed even if someone is late, because a reserve fund covers them.

Arabic-first (RTL, Arabic-Indic digits) with an English locale at `/en`.

| Home | How it works (live fee calculator) |
|---|---|
| ![Home](tests/screenshots/home-1440.png) | ![Calculator](tests/screenshots/how-1440.png) |

| Dashboard — جمعياتي | Circle building — floors are rounds |
|---|---|
| ![Dashboard](tests/screenshots/dashboard-1440.png) | ![Circle](tests/screenshots/circle-1440.png) |

| Join wizard (7 steps) | Mobile |
|---|---|
| ![Join](tests/screenshots/join-1440.png) | ![Mobile home](tests/screenshots/home-390.png) |

## What's inside

- **Marketing site** — home, how-it-works with the fee calculator, about, card, careers (jobs from the DB), contact (rate-limited form), blog (7 MDX posts), privacy/terms.
- **Join wizard** — 7 steps with the choices in the URL; phone + OTP login at step 5 without losing earlier choices; mock ID upload that never stores a file; contract summary from the real schedule; transactional matching into the nearest forming circle; contract PDF.
- **App** — dashboard with the next-installment receipt and stamp, arched circle windows with progress strips, the "أخبار الحارة" feed and commitment score; the circle "building" (current floor = basket coming down) with a ledger of rotated stamps; card balance; profile.
- **Jobs** — a daily, idempotent cron tick: reminders, card auto-charge, marking late, covering from the reserve on payout day, sending payouts, recovery with a late fee, commitment score.
- **Admin** — circles, overdue installments, reserve ledger, "run cron now" (optionally as of another date) and a per-user "force payment failure" switch to demo defaults.
- **PWA, SEO, a11y** — manifest, icons, offline page, sitemap, robots, OG images, JSON-LD; axe checks in Playwright; no horizontal scroll down to 360px.

## Run it

Requirements: Node 20+, pnpm, Docker.

```bash
pnpm install
cp .env.example .env          # then set AUTH_SECRET (npx auth secret)
pnpm db:up                    # Postgres on localhost:5433
pnpm prisma migrate deploy
pnpm db:seed
pnpm dev                      # http://localhost:3000
```

Log in at `/login` with **01000000001** (أبانوب رشدي, also admin). The OTP appears in a toast on screen; nothing is sent.

### Checks

```bash
pnpm lint
pnpm typecheck
pnpm test                     # Vitest: fee engine + fake-clock cron simulation
pnpm test:coverage            # lib/fees.ts is at 100% lines
pnpm test:e2e                 # Playwright: join flow, pages, axe, screenshots (reseeds the DB)
```

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    M[Marketing pages<br/>RSC + next-intl]
    W[Join wizard<br/>client, state in URL]
    A[App pages<br/>dashboard · circle · card]
  end
  subgraph "Next.js server"
    SA[Server actions<br/>Zod-validated, authz]
    AUTH[Auth.js<br/>phone + OTP, JWT]
    FEES[lib/fees.ts<br/>pure fee engine]
    MATCH[lib/matching.ts<br/>serializable tx]
    JOBS[lib/jobs/tick.ts<br/>repo interface]
    PDF[/api/contract<br/>react-pdf/]
    CRON[/api/cron/tick/]
  end
  subgraph Mocks
    SMS[MockSmsProvider]
    PAY[MockPaymentProvider]
    NOTI[Notifications → feed]
  end
  DB[(PostgreSQL<br/>Prisma)]

  M --> FEES
  W --> SA --> MATCH --> FEES
  W --> AUTH --> SMS
  A --> SA
  SA --> JOBS
  CRON --> JOBS --> PAY
  JOBS --> NOTI
  MATCH --> DB
  JOBS --> DB
  AUTH --> DB
  PDF --> DB
```

- **One fee engine.** `lib/fees.ts` is pure and 100 % unit-tested. The calculator, the wizard summary, matching, the contract and the seed all call the same `buildSchedule`.
- **Jobs behind a repository.** `tick()` talks to a `TickRepo` interface: `PrismaTickRepo` in production, `MemoryTickRepo` in tests. A fake-clock test runs a full 10-month circle with two defaulters, twice per day, and checks every payout and the exact reserve ledger.
- **Money is integer piasters** end to end; formatting happens only in `lib/format.ts`.

More: [docs/DECISIONS.md](docs/DECISIONS.md) · [docs/VISUAL_QA.md](docs/VISUAL_QA.md) · [docs/DEPLOY.md](docs/DEPLOY.md)

## Project layout

```
app/[locale]/(marketing)/   public pages        app/[locale]/join/   wizard
app/[locale]/app/           signed-in app       app/[locale]/admin/  admin
app/api/                    auth, cron, contract PDF
lib/fees.ts  lib/matching.ts  lib/jobs/  lib/providers/  lib/queries.ts
config/fees.ts              demo percentages and dates
prisma/                     schema, migrations, seed
content/blog/               MDX posts
messages/                   ar.json, en.json
tests/unit  tests/e2e  tests/screenshots
design-reference/           the original design files
```

---

Portfolio project by Abanoub Rashdy, 2026. Illustrations from the project's design files.
