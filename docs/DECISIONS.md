# Decisions

Defaults chosen while building, so they can be reviewed or changed later. Everything here is a **demo** choice — no real payments, lending or ID handling happens.

## Money and the fee engine

- **Integer piasters everywhere** (`amount × 100`). Formatting only happens at the edges (`lib/format.ts`). Percentages are demo values from `config/fees.ts`.
- **Rounding:** each installment is rounded down; leftover piasters go on the last installment, so a schedule always sums to the exact total. Early-slot fees are split the same way and tracked separately on each installment as `feeAmount`, so the pot share and the fee are always separable.
- **Dates:** installments are due on the **1st** of each month; the month's payout is sent on the **20th** (`FEES.dueDay`, `FEES.payoutDay`). A new circle starts on the 1st of next month.
- **Discounts are paid for by the reserve.** Late slots pay less than `amount / n`, so on payout day the reserve tops up the pot (`DISCOUNT_SUBSIDY`). Early-slot fees flow into the reserve (`FEE_INCOME`). That keeps the reserve ledger complete and testable.

## Defaults, covering and recovery

- An unpaid installment becomes `LATE` the day after its due date (score −5).
- On **payout day**, all `LATE` installments up to that round are `COVERED` by the reserve (`DEFAULT_COVER`, pot share only), then the payout is sent in full. Covering on payout day (not on the due date) gives members a grace window and keeps the "لسه" stamp meaningful.
- When a covered member pays: `RECOVERY` (+ pot share), plus `LATE_FEE` (1 % of the installment, `FEES.lateFeePct`). Paying a `LATE` (not yet covered) installment also charges the late fee.
- Added two reserve reasons beyond the brief — `LATE_FEE` and `DISCOUNT_SUBSIDY` — and one installment status, `PROCESSING` ("بيتراجع": a manual transfer under review). The mock reviewer approves it after 2 days.
- Card (`CARD`) members are auto-charged on the due date and retried daily while late/covered.
- The reserve may go negative: the platform guarantees payouts. The seed adds 10,000 EGP of starting capital to جمعية الشغل.
- A `FORMING` circle that reaches its start date without filling moves one month later (`rollFormingCircles`).

## Commitment score and early slots

- New members start at **70**; +1 per on-time payment (max 100), −5 per late one.
- Slots 1–2 need **score ≥ 75 and an income document** (`earlySlotsUnlocked`). A brand-new user can upload the document but stays locked until their score rises; the wizard explains this.
- New users have a max payout of 50,000 EGP; the wizard blocks larger amounts.

## Auth, privacy and security

- Auth.js v5 Credentials provider ("phone-otp") with **JWT sessions**. OTP codes are HMAC-hashed, expire in 5 minutes, allow 5 attempts.
- The mock SMS provider logs the code; the UI shows it in a toast outside production, or in production when `DEMO_SHOW_OTP=true` (so a deployed demo is usable).
- OTP rate limits: 3 / 10 min per phone and 10 / hour per IP in production (relaxed in dev for tests). Contact form: 3 / 10 min per IP. In-memory limiter behind a `RateLimiter` interface; swap for Upstash in production.
- **ID images are never stored.** The browser checks type/size, discards the file, and the server records a boolean flag.
- Fellow members are shown as first name + initial (`anonymize`). Circle pages return 404 to non-members.
- The contract PDF is rendered on demand from stored data (`/api/contract/[id]`, owner or admin only) instead of storing a file.

## i18n

- `next-intl`, Arabic default with no prefix, English under `/en` (`localePrefix: "as-needed"`).
- Arabic-Indic digits via `Intl.NumberFormat('ar-EG')`. ICU plurals receive a pre-formatted `{d}` so plural sentences also use Arabic-Indic digits.
- Blog posts have English titles/excerpts; bodies are Arabic only (marked `lang="ar"`).
- Feed items store a `kind` + `data` and are rendered in the viewer's language.

## Seed

- Dates are relative to "now", so the demo always looks current (round 4 of جمعية الشغل is the current month).
- Two extra users (شريف نبيل, دينا عصام) fill the 12-slot جمعية الجيران.
- Abanoub is `ADMIN` so the portfolio owner can open `/admin` with the same demo login.
- جمعية العيلة puts Abanoub in slot 5 (−2 %) as the brief asks; that means his payout is round 5, not 3 as drawn.
- A forming 20,000 / 10 circle with slots 4, 6, 9 taken shows the "taken" state in the wizard. The e2e suite reseeds before running.

## Stack

- Next.js 15 (App Router), Prisma 6 (Prisma 7 changes configuration; not needed here), Tailwind v4 tokens in `@theme`, Zod 3.
- Fonts via `next/font/google`. The PDF uses a bundled Noto Kufi Arabic TTF.

## Referral reward (2026-11-16)

A referral code gives a flat discount (`FEES.referralDiscount`, EGP) on one installment to each side: the new member's first installment and the inviter's next unpaid one. It comes off the pot share only (`discountInstallment`), so on payout day the reserve tops the pot up through the same `DISCOUNT_SUBSIDY` entry as late-slot discounts. A code works once, and a member can only be referred once. `scripts/check-referral.ts` checks the whole flow against the dev database and cleans up after itself.

## Contract PDF font (2026-11-16)

The PDF uses Tajawal. Noto Kufi Arabic builds dotted letters from parts, and `@react-pdf/renderer` misplaced those dots in right-to-left text (ج lost its dot, ف read as م). Tajawal ships whole letters and renders correctly; checked by rasterising the PDF with an independent renderer (PyMuPDF).

