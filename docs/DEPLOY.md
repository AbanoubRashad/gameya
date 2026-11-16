# Deploying (Vercel + Supabase)

Not deployed yet. These are the steps.

## 0. Where things stand (2026-11-16)

- The Vercel project `gameya` exists and this folder is linked to it (`.vercel/`), but nothing is deployed yet.
- There is no GitHub repository yet, and no hosted database: the Supabase free plan's two project slots are in use by other projects.
- Two steps need the account owner, then the rest is scripted:

```bash
# 1) GitHub: create an empty public repo named "gameya" at https://github.com/new, then
git remote add origin https://github.com/<you>/gameya.git
git push -u origin master

# 2) Database: a free Neon Postgres through Vercel (you accept Neon's terms once)
npx vercel integration accept-terms neon
npx vercel integration add neon --billing-plan free_v3 --name gameya-db --meta region=fra1 --meta auth=false
#    This sets DATABASE_URL (pooled) and DATABASE_URL_UNPOOLED on the project.
#    Add DIRECT_URL with the same value as DATABASE_URL_UNPOOLED, plus AUTH_SECRET, AUTH_TRUST_HOST=true,
#    CRON_SECRET, NEXT_PUBLIC_SITE_URL and DEMO_SHOW_OTP=true (see the table below).

# 3) Schema + demo data, then deploy
npx vercel env pull .env.production.local
npx dotenv -e .env.production.local -- npx prisma migrate deploy
npx dotenv -e .env.production.local -- npx prisma db seed
npx vercel deploy --prod
```

Any Postgres works (Prisma only needs the two URLs); Supabase is described below for when a slot is free.

## 1. Database (Supabase)

1. Create a Supabase project (region close to Egypt, e.g. `eu-central-1`).
2. In **Project Settings → Database → Connection string**, copy:
   - the **pooled** (Supavisor, port 6543, `?pgbouncer=true`) URL → `DATABASE_URL`
   - the **direct** (port 5432) URL → `DIRECT_URL`
3. From your machine, with those two variables in `.env`:
   ```bash
   pnpm prisma migrate deploy
   pnpm db:seed          # optional: demo data
   ```

## 2. App (Vercel)

1. Import the Git repository in Vercel (framework: Next.js; install `pnpm install`, build `pnpm build`).
2. Environment variables (Production and Preview):
   | Name | Value |
   |---|---|
   | `DATABASE_URL` | Supabase pooled URL |
   | `DIRECT_URL` | Supabase direct URL |
   | `AUTH_SECRET` | `npx auth secret` |
   | `AUTH_TRUST_HOST` | `true` |
   | `CRON_SECRET` | a long random string |
   | `NEXT_PUBLIC_SITE_URL` | `https://your-domain` |
   | `DEMO_SHOW_OTP` | `true` to show the demo OTP on screen (there is no real SMS) |
3. `vercel.json` already schedules `GET /api/cron/tick` daily at 05:00 UTC. Vercel sends `Authorization: Bearer $CRON_SECRET`; the route rejects anything else.
4. Deploy, then open `/login` and use the demo account `01000000001`.

## 3. Production notes

- **Rate limiting** is in-memory (one instance). On Vercel, implement `RateLimiter` (`lib/ratelimit.ts`) with Upstash Redis (`@upstash/ratelimit`) and export it as `rateLimiter`.
- **Payments, SMS, KYC** are mocks behind interfaces (`lib/providers/*`). Real providers are regulated by the Central Bank of Egypt; do not enable real money movement without the required licences.
- The contract PDF reads `assets/fonts/*.ttf` and the blog reads `content/blog/*.mdx` at runtime; both are listed in `outputFileTracingIncludes` in `next.config.ts`.
