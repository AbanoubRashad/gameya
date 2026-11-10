# Build "جمعية" (Gameya): a digital money-circle web app (portfolio demo)

You are a senior full-stack engineer. Build the project described below **from scratch** in this folder (`I:\My Projects\Gameya`). Work autonomously through the phases in order. Commit locally at the end of each phase. **Never push** to any remote without my explicit approval.

---

## 0. Ground rules (read first, follow always)

1. **This is a portfolio DEMO, not a financial product.** Collecting money, lending (early slots), and covering defaults are regulated by the Central Bank of Egypt. So:
   - No real payment provider is ever called. Every payment, payout, card and KYC check goes through **mock adapters** behind interfaces, so real providers could be plugged in later.
   - **Never store real national ID images.** The ID-upload step accepts a file, validates type and size in the browser, then discards it. On the server it saves only a flag (`front_uploaded = true`). Show this clearly in the UI.
   - Keep a top banner on every page: `نسخة تجريبية · مشروع بورتفوليو · مفيش فلوس حقيقية بتتحرك`.
   - Fee and discount percentages are **demo values** taken from the config (section 5). Never copy numbers, text, images or branding from any real company.
2. **Git:** do NOT add any `Co-Authored-By: Claude` trailer, any "Generated with Claude" line, or any Claude/Anthropic attribution to commits, PRs, the README or code comments. Commit messages are short and in English, using Conventional Commits (`feat:`, `fix:`, `test:`, `chore:`).
3. Ask me only for decisions that cannot be undone, or for secrets. Otherwise choose sensible defaults, write them down in `docs/DECISIONS.md`, and continue.
4. Before you finish each phase: run lint, typecheck and tests, and they must all pass.

---

## 1. Design reference (source of truth for the look)

Everything is in `design-reference/`:

| File | Screen |
|---|---|
| `Balcony.dc.html` | Home / landing page |
| `How.dc.html` | How it works, with an interactive fee calculator |
| `About.dc.html` | About us |
| `Card.dc.html` | The "كارت جمعية" prepaid card (concept) |
| `Careers.dc.html` | Careers |
| `Contact.dc.html` | Contact |
| `Blog.dc.html` | Blog ("دفتر النصايح") |
| `Legal.dc.html` | Privacy and Terms (two tabs) |
| `Join.dc.html` | 7-step join wizard (interactive) |
| `Home.dc.html` | Logged-in dashboard ("جمعياتي") |
| `Circle.dc.html` | Circle detail ("عمارة الجمعية") |
| `images/*.webp` | Illustrations to use as-is |

These are **Design Component** files. The HTML inside `<x-dc>` is the markup. Inline `style` values are the exact spacing, colors, borders and radii. The `<script data-dc-script>` block contains the UI logic. In that logic, `{{ hole }}` placeholders come from `renderVals()`, and `<sc-for>` / `<sc-if>` mean loop and condition. **Read each file and rebuild it faithfully as React components.** Do not copy the DC runtime.

Images in the HTML point to `/_blob/<id>`. Map them to local files like this:

| blob id | file |
|---|---|
| 0aaf641ea08a96d15dcb08114a3b5220 | images/balcony-canva.webp |
| ac8be1b3348043f7a46a34925f11e4cc | images/basket.webp |
| 3f385d1b1b2b0a2f26c7803474212b0b | images/calendar.webp |
| b25272fd02498b0acb73eea94f2e97e3 | images/envelopes.webp |
| 0fa69ec9b57db57a0ba35c9ef34919d6 | images/jar.webp |
| d16c50408aee870bd3d5be0658b16170 | images/school.webp |
| 7ee9f35b18aa197cdfd0b07a15ccef1e | images/stairs.webp |

### Design tokens ("بلكونة" style)

```
--cream:      #F3E6CF   (page background)
--paper:      #FFF9EC   (cards, forms)
--sand:       #EBD9B8   (alternating rows)
--ink:        #2A1E17   (text, 2–3px borders)
--muted:      #6B5444   (secondary text)
--terracotta: #A63F1F   (primary CTA, accents)  --brick: #C4532F
--teal:       #1F5B5B   (secondary CTA, panels)
--mustard:    #E3A72F   (highlights)
--line:       #B79C7E   (dashed dividers)
Fonts: "Aref Ruqaa" 700 (display / headings), "Noto Kufi Arabic" 400/600/700 (body)
Signature shapes: arched tops (border-radius: Npx Npx 0 0), 2px ink borders,
hard offset shadows (8px 8px 0 teal|terracotta), rotated rubber-stamp labels, ruled-notebook form.
```

- RTL first: `<html lang="ar" dir="rtl">`. Add an English locale (`/en`) with `dir="ltr"`, and mirror the layout with logical CSS properties.
- **Arabic-Indic digits** in Arabic UI: use `Intl.NumberFormat('ar-EG')`. Use Latin digits in English.
- Responsive down to 360px. No horizontal scroll. Touch targets at least 44px.
- Accessibility: real `<button>`/`<a>`/`<label>`, visible focus rings, `aria-pressed` on toggle chips, `role="tablist"` on Legal, WCAG AA contrast.

---

## 2. Tech stack

- **Next.js 15 (App Router) + TypeScript (strict)**, React Server Components where natural
- **Tailwind CSS v4**, with the tokens above in `@theme`; fonts via `next/font/google`
- **PostgreSQL + Prisma** (Docker Compose for local; works with Supabase in prod)
- **Auth:** Auth.js (NextAuth v5) with **phone + OTP**. OTP sending is a mock `SmsProvider` that logs the code in dev and shows it in a dev-only toast
- **i18n:** `next-intl` (ar default, en)
- **Validation:** Zod, shared between client and server
- **Jobs / scheduling:** a simple cron route (`/api/cron/tick`) callable by Vercel Cron; the logic sits in `lib/jobs/*` so it can be tested
- **Testing:** Vitest (unit), Playwright (e2e + visual screenshots)
- **PWA:** manifest, icons, offline fallback page
- Deploy target: Vercel + Supabase (document the steps; don't deploy)

---

## 3. Routes

Marketing (public), same nav on all: إزاي بتشتغل · من إحنا · الكارت · شغل معانا · النصايح · كلمنا, plus the CTA "ادخل جمعية".

| Route | Design |
|---|---|
| `/` | Balcony.dc.html |
| `/how-it-works` | How.dc.html (calculator uses the real fee engine) |
| `/about` | About.dc.html |
| `/card` | Card.dc.html |
| `/careers` | Careers.dc.html (jobs come from a seed table) |
| `/contact` | Contact.dc.html (form saves `ContactMessage`, rate-limited) |
| `/blog`, `/blog/[slug]` | Blog.dc.html (MDX posts in `content/blog`, 7 posts matching the design titles, short original Arabic text) |
| `/legal/privacy`, `/legal/terms` | Legal.dc.html (two routes, same tab UI) |

App (auth required):

| Route | Design |
|---|---|
| `/join` | Join.dc.html: 7-step wizard; state in URL search params + server draft |
| `/app` | Home.dc.html: dashboard |
| `/app/circles/[id]` | Circle.dc.html: building of floors = rounds, ledger with stamps |
| `/app/card` | Simple card balance + transactions (mock) |
| `/app/profile` | Name, phone, address, commitment score, KYC status |
| `/admin` | Minimal admin (role `ADMIN`): circles, members, overdue installments, reserve ledger, "run cron now" |

---

## 4. Domain model (Prisma)

```
User(id, phone unique, name, role[USER|ADMIN], locale, createdAt)
Address(userId, governorate, area, line)
KycStatus(userId, frontUploaded bool, backUploaded bool, extraDocUploaded bool, verifiedAt?)   // flags only, no files
CreditProfile(userId, score 0..100 default 70, maxPayout int, earlySlotsUnlocked bool)
Circle(id, payoutAmount int (EGP), months 6|10|12, startDate, status[FORMING|ACTIVE|COMPLETED])
Slot(id, circleId, position 1..months, feePct decimal (+fee / −discount), memberId?)
Membership(id, circleId, userId, slotId, contractSignedAt, paymentMethod[INSTAPAY|CARD|BANK_CARD|WALLET|FAWRY], referralCode?)
Installment(id, membershipId, monthIndex, dueDate, amount int, status[DUE|PAID|LATE|COVERED], paidAt?)
Payout(id, membershipId, amount, scheduledFor, status[SCHEDULED|SENT], sentAt?)
ReserveEntry(id, circleId, installmentId?, amount (+ in / − out), reason[DEFAULT_COVER|RECOVERY|FEE_INCOME])
Referral(code unique, ownerId, usedById?, discountApplied int)
ContactMessage, Job, AuditLog(actorId, action, entity, entityId, meta json, at)
```

All money is stored as **integer EGP piasters** (×100). Format money only at the edges.

---

## 5. Fee engine (core logic, pure functions in `lib/fees.ts`, 100% unit-tested)

Config in `config/fees.ts`:

```ts
export const FEES = {
  earlyMaxPct: 8,  earlyMinPct: 4,     // fee on payout amount, early third
  lateMinPct: 2,   lateMaxPct: 4,      // discount on installments, late third
  amounts: [10000, 20000, 50000, 100000, 150000, 200000],
  durations: [6, 10, 12],
  earlyLockedSlots: 2,                 // need extra doc + score >= 75
};
```

For `n` months and slot `s` (1-based), with `third = floor(n/3)`:

- **Early** (`s <= third`): `feePct = earlyMax − (s−1) × (earlyMax−earlyMin)/max(third−1,1)`.
  Fee = `amount × feePct/100`, **spread evenly across installments 1..s**.
  Installments 1..s = `amount/n + fee/s`. Installments s+1..n = `amount/n`.
- **Middle**: no fee, no discount. Every installment = `amount/n`.
- **Late** (`s > n − third`): `discPct = lateMin + (s−(n−third)−1) × (lateMax−lateMin)/max(third−1,1)`.
  Every installment = `amount/n × (1 − discPct/100)`.
- Rounding: compute in piasters and round each installment **down**. Put the remainder piasters on the last installment, so the sum is exact.

`buildSchedule({amount, n, slot, startDate})` returns `{ installments[], payoutDate, feePct, totalPaid }`. Required test table (n=10, amount=20,000):

| slot | feePct | inst 1..s | rest | total |
|---|---|---|---|---|
| 1 | +8 | 3,600 | 2,000 | 21,600 |
| 2 | +6 | 2,600 | 2,000 | 21,200 |
| 3 | +4 | 2,266.67… → exact split | 2,000 | 20,800 |
| 5 | 0 | 2,000 | 2,000 | 20,000 |
| 8 | −2 | 1,960 | — | 19,600 |
| 10 | −4 | 1,920 | — | 19,200 |

Also test n=6 and n=12, and invariants: totals are exact, and no negative values.

The `/how-it-works` calculator and the `/join` summary **must** both call this same function. Their output must match the design's numbers.

---

## 6. Flows

### 6.1 Join wizard (`/join`), 7 steps exactly as in `Join.dc.html`

1. Payout amount (arched buttons)
2. Duration 6/10/12 (shows approximate installment)
3. Slot picker: arched windows with month, and a tag `+x٪` / `ببلاش` / `−x٪`. Slots 1–2 are tagged `بمستند` until `earlySlotsUnlocked`. Slots already taken in the matched circle are disabled.
4. Payment method (5 options, radio-card style)
5. ID upload: front and back required, extra income document optional. Mocked as described in section 0. If slot ≤ 2 and there's no extra doc, show the inline alert from the design and block Next.
6. Address + contract summary (generated from the real schedule) + "قريت العقد وموافق" checkbox. Store `contractSignedAt` and a server-rendered contract PDF (use `@react-pdf/renderer`) in the user's area.
7. Review + referral link, then **Confirm**. This shows the rotated "اتسجلت" stamp and the CTA to `/app`.

The live summary aside updates on every change. Login (phone OTP) happens **at step 5** if not logged in; keep the earlier choices in the draft.

**Matching on confirm (inside a transaction):** find a `FORMING` circle with the same amount and months where that slot is free. If there is none, create a new circle with all slots. Assign the slot and create the installments and payout from `buildSchedule`. When all slots are filled, set status `ACTIVE`; `startDate` = the 1st of next month.

### 6.2 Payments (mock)

The `PaymentProvider` interface has `charge(installment)` and `payout(payout)`. `MockPaymentProvider` succeeds by default. A dev-only toggle on `/admin` forces failures for a chosen user, so I can demo defaults.

### 6.3 Daily cron (`lib/jobs/tick.ts`)

1. Reminders: 2 days before the due date and on the due date. `NotificationProvider` (mock WhatsApp/SMS) logs the message and stores it for the dashboard's "أخبار الحارة" feed.
2. Auto-charge installments that are due, for `CARD` users.
3. Mark unpaid installments that are past due as `LATE`. **Cover** them from the reserve (`ReserveEntry −amount`, installment `COVERED`) so the slot owner's payout is never short.
4. On payout day: send the payout to that month's member (`Payout SENT`).
5. Recovery: when a late member pays later, add `ReserveEntry +amount (RECOVERY)` plus a late fee from config.
6. Commitment score: +1 for each on-time payment (max 100), −5 for each late one. Unlock early slots at ≥ 75 with an extra doc.

Everything is idempotent (safe to run twice), logged to `AuditLog`, and has unit tests with a fake clock.

### 6.4 Dashboard and circle detail

Build them exactly like `Home.dc.html` and `Circle.dc.html`, from real data: the next-installment receipt with its rotated stamp, the arched circle windows with images and a progress strip, the "أخبار الحارة" feed, the commitment card, the building of floors (current floor mustard "السبت نازل ⬇", your floor terracotta), and the ledger with rotated stamps (مدفوع / لسه / بيتراجع / اتغطّى).

---

## 7. Security and quality

- Server actions and route handlers validate with Zod. AuthZ checks on every circle and membership read: users only see their own data plus anonymized fellow members (first name + initial).
- Rate limit OTP and the contact form (in-memory in dev, Upstash-ready interface).
- CSRF protection via Auth.js, secure cookies, no secrets in client bundles. Add `.env.example`.
- Lighthouse ≥ 90 on Performance/Accessibility/Best-Practices/SEO for `/` and `/how-it-works` (mobile).
- SEO: metadata per page, OG images (use the illustrations), `sitemap.xml`, `robots.txt`, JSON-LD `Organization`.

---

## 8. Seed data (must match the design)

Users: أبانوب رشدي (demo login `+201000000001`, OTP shown in dev), مريم عادل, محمود سمير, كريم حسن, سارة مجدي, هاني فوزي, نادين سامي, عمرو خالد, ياسمين علي, مينا جرجس.
Circles: "جمعية الشغل" (20,000 / 10 months, round 4 active, Abanoub in slot 7, Karim and Hany late), "جمعية العيلة" (6,000 / 6 months, discount slot), "جمعية الجيران" (6,000 / 12, already paid out to Abanoub). Commitment: Abanoub 100, Maryam 98, Karim 72. Also seed 4 jobs and 7 blog posts.

---

## 9. Phases and acceptance criteria

**Phase 1: Foundation.** Next.js, Tailwind tokens, fonts, i18n, layout with the demo banner and nav/footer, Prisma schema + Docker Postgres + seed, Auth (phone OTP mock), CI script (`lint`, `typecheck`, `test`).
✅ `pnpm dev` runs; seed works; I can log in as Abanoub.

**Phase 2: Fee engine.** `lib/fees.ts` + config + full Vitest suite (table in section 5, n=6/12, invariants).
✅ 100% line coverage on `lib/fees.ts`.

**Phase 3: Marketing site.** All 8 marketing routes pixel-faithful to the designs, the calculator wired to the engine, MDX blog, contact form.
✅ Playwright screenshots at 1440 and 390 widths saved to `tests/screenshots/` and compared side-by-side with the design files (write a short `docs/VISUAL_QA.md` listing any differences and fixing them).

**Phase 4: Join wizard + matching.** All 7 steps, validation, OTP at step 5, contract PDF, transactional matching.
✅ e2e test: a new user joins slot 5 of 20k/10m, then sees it on `/app` with the correct installments.

**Phase 5: Dashboard, circle detail, card, profile.**
✅ Seeded data renders exactly like `Home.dc.html` and `Circle.dc.html`.

**Phase 6: Jobs + defaults + admin.** Cron tick, reminders, auto-charge, cover from reserve, payout, recovery, score updates, minimal admin with "force failure" and "run cron now".
✅ Fake-clock tests for a full 10-month circle with 2 defaults: every payout is sent in full, and the reserve balance matches the expected ledger.

**Phase 7: Polish.** PWA, SEO, Lighthouse, accessibility pass (axe in Playwright), empty and error states in the same style, `README.md` (what it is, screenshots, how to run, architecture diagram in Mermaid, the "demo only" disclaimer), `docs/DEPLOY.md` for Vercel + Supabase.
✅ All checks are green and the README has screenshots.

At the end, give me a short summary: what was built, how to run it, test results, known gaps, and suggested next steps. Remember: commit locally after each phase, **no Claude attribution**, **don't push**.
