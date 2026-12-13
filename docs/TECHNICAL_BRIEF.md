# Seatwise: technical brief

The full write-up, with diagrams and worked examples, is the project report in this folder (`Seatwise_CDS421_Mini_Project_Report.pdf`). This page is the short version for developers.

## Request flow

A page is a React Server Component. It reads PostgreSQL through Prisma, computes in pure TypeScript modules (`lib/exams.ts`, `lib/guide.ts`, `lib/score.ts`, `lib/recommend/*`), and streams HTML. Every change goes through a server action that checks the session and role, validates input with Zod, writes in a transaction where money or consent is involved, and appends to the audit log.

## Calculations

**Admission chance (JoSAA).** For a programme with last closing rank `c` and a student rank `r`:

    P(admit) = Φ( (ln c − ln r) / σ ),   σ = k · (q90 − q10) / (2 · 1.2816),   k = 1.3

`q10` and `q90` come from LightGBM quantile regression on the programme's history. Bands: Safe ≥ 0.8, Target 0.4–0.8, Reach 0.1–0.4. Rolling back-tests (`ml/reports/cutoff_model.json`):

| Year | Log loss, learned σ | Log loss, constant σ | Brier, learned σ |
|---|---|---|---|
| 2022 | 0.3145 | 0.3643 | 0.0973 |
| 2023 | 0.3073 | 0.3471 | 0.0945 |
| 2024 | 0.280 | 0.3381 | 0.0864 |

For 2024, admit outcomes give a Brier score of 0.0863 and an expected calibration error of 1.78%; 80.5% of closing ranks fell inside the 10–90% band. A LightGBM point forecast of the closing rank was tried and rejected: it was worse than "same as last year" in every year.

**Class 12 marks** do not change the JoSAA probability. They are an eligibility gate (for example 75%, or 65% for SC/ST, for NIT/IIIT seats), checked per exam in `lib/exams.ts`.

**Seatwise Score (0–100)**, marks first: 55% Class 12 + 30% best comparable exam (JEE Main `e^(−rank/150000)`, NEET score/720, percentile exams percentile/100). With no comparable exam, Class 12 carries 85%. Up to 10 points for checked documents (6 for uploaded) and 5 for profile completeness.

**Intent Engine.** Event weights: view 1, filter 2, predict 3, compare 4, save 5, apply link 8. Interest = Σ weight · 2^(−age/14 days). It only runs after consent (`sw_consent` cookie); the anonymous id `sw_aid` is HttpOnly. Under-18s are not tracked without guardian approval.

**Offer acceptance.** L2 logistic regression (λ = 0.1, 600 steps, learning rate 0.3) on prestige, course match, home state, scholarship (₹ lakh), amount over budget (₹ lakh) and rank margin. Competing open offers: `P = e^u / (1 + e^u + Σ e^{u_k})`. Disabled until 40 answered offers; trained separately for real and demo colleges.

## Marketplace and money

- Packs: Starter ₹1,000 = 5 credits, Growth ₹4,500 = 25, Season ₹15,000 = 100.
- `CreditLedger` is append-only; the balance is the sum. A unique `(reason, refId)` makes purchases, unlocks and credit-backs idempotent. Spends take a Postgres advisory lock.
- Razorpay: the checkout signature is an HMAC-SHA256 of `order_id|payment_id`. The webhook verifies its body HMAC and stores the event id, so retries are ignored.
- Guardrails: 100 offers per college per 7 days, at most 10 open offers per student, a 48-hour credit-back, and offers pause when under 60% of 5+ ratings are "helpful".

## Privacy

Consent is per college, per field, with an expiry and a receipt. Students can see who holds their details, withdraw, export their data and delete their account. "About me" (`lib/about.ts`) rejects phone numbers, emails, links, domains and social handles. Uploaded marksheets are checked by magic bytes (PDF, PNG, JPEG) and stored in the database, served only to admins with `nosniff`.

## SEO

Server rendering, `generateMetadata` on every public page, JSON-LD (`CollegeOrUniversity`) on college pages, `app/sitemap.ts` (colleges, exams, courses; never demo rows) and `app/robots.ts` (disallows `/me`, `/desk`, `/admin`, `/api`, onboarding and sign-in).

## Data

70,018 AISHE institutions (10,062 government, 5,945 aided, 36,054 private), 901 NIRF rows, 1,075 JoSAA programmes, 72,134 closing ranks (2016–2024), 11,146 chance bands for 2025, 20 entrance exams and 30 course guides. Names are matched with RapidFuzz `token_sort_ratio ≥ 93` plus 30 reviewed manual matches.
