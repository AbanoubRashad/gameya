# Deploying (Vercel + Supabase)

Not deployed yet. These are the steps.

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
