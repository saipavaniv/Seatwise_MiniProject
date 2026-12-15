# Seatwise

**College admissions guidance for every Class 12 student in India, and a consent-based way for colleges to reach them.**

Seatwise puts India's official education data in one place: 70,018 institutions from the AISHE directory, NIRF rankings, 72,134 JoSAA closing ranks, and the rules and dates of 20 entrance exams. A student enters their Class 12 marks and stream and sees what is open to them: which exams their marks qualify for and when they close, colleges for each course they like, one clear next step, and a Plan B when marks are low. Colleges see only anonymous profiles. They can shortlist a student for free, and they pay one credit to see contact details only after the student says yes and chooses what to share.

![Seatwise landing page](docs/screenshots/01-landing.jpg)

| Student home | College desk | Admin (demo marketplace) |
|---|---|---|
| ![Student home](docs/screenshots/03-student-home.jpg) | ![College desk](docs/screenshots/05-college-desk.jpg) | ![Admin](docs/screenshots/07-admin-demo.jpg) |

---

## What it does

**For students (every stream, not only JEE)**
- Four-step onboarding: marks and stream (PCM, PCB, PCMB, Commerce, Arts, Vocational), exams, courses, visibility, plus an optional 300-character anonymous "About me".
- One Home page: where you are, the one thing to do next, shortlists from colleges, a Plan B (low marks, or no college has written in 21 days), colleges per course in separate tabs, and your exams with live status.
- 30 course guides and 20 entrance exams, each with its Class 12 marks rule, dates and official link. Exams are filtered by stream, so a Commerce student never sees JEE.
- JoSAA admission chances for JEE students, from a calibrated model with published back-tests.
- Full control of their data: consent receipts, a list of every college holding their details, withdrawal, data export and account deletion. Under-18s need a parent's approval before colleges can see them.

**For colleges**
- Find students by course, exam, marks, state, "saved your college" and "wrote an About me". Profiles show bands, never names.
- Shortlist ("we would like to know more about you") or send an offer with a scholarship. Both are free; at most 100 per week.
- A predicted acceptance rate, learned from answered offers.
- Connect Credits through Razorpay. One credit opens one student's details, only after that student accepted.

**For the operator**
- College approvals, document checks, exam date editing, marketplace health, payments and the append-only credit ledger, the Intent Engine, datasets and model back-tests, and an audit log.

## Engineering highlights

| Area | What was built |
|---|---|
| **Data pipeline** | Python + pandas joins AISHE, NIRF and JoSAA. Institution names are matched with RapidFuzz (`token_sort_ratio ≥ 93`) plus 30 reviewed manual matches. Ownership (government / aided / private) is derived for 52,061 institutions. |
| **Admission-chance model** | Log-normal model centred on last year's closing rank, with a per-programme spread from LightGBM quantile regression (q10/q90). Back-tested on 2022–2024; for 2024, Brier 0.0863 and expected calibration error 1.78%. The learned spread cut log loss by 11–17% against a constant spread. |
| **Marketplace integrity** | Append-only credit ledger with a unique `(reason, refId)` key, an advisory lock on spends, idempotent Razorpay webhooks verified by HMAC, a 48-hour credit-back, weekly offer caps, a 10-offer cap per student, and automatic pausing of colleges that students rate as pushy. |
| **Privacy by design** | Phone numbers are encrypted in the database (AES-256-GCM, bound to the student's id), and **not even Seatwise admins can see them**: admin screens show masked emails only. A number is decrypted at one moment, for one college: after the student said yes, chose to share it, and the college opened the contact. Consent receipts, DPDP-style guardian approval, data export and deletion. "About me" rejects contact details. |
| **Student safety** | "Report this college" on every offer and contact. Only admins read reports; the college gets an anonymous warning (reason + message, never who reported) and can be paused from sending offers for 14 days. |
| **Intent Engine** | First-party, opt-in cookies only. Page views, filters, saves and comparisons become interest scores with a 14-day half-life, merged into the account at sign-in. |
| **Offer acceptance** | L2-regularised logistic regression on six features (prestige, course match, home state, scholarship, amount over budget, rank margin), with competing offers modelled as a multinomial choice. Shown only after 40 answered offers; demo offers never train the real model. |
| **SEO** | Server-rendered pages, per-page metadata, JSON-LD on college pages, a generated sitemap, and robots rules that keep private areas out of search. |
| **Testing** | 42 unit tests (Vitest) and 27 end-to-end tests (Playwright) that drive the whole money flow (college shortlists → student accepts → college spends exactly one credit → contact opens), the report-and-warning flow, and check that phone numbers are stored encrypted and never reach admin screens. CI runs everything on each push. |

## Architecture

```mermaid
flowchart LR
  subgraph Offline["Offline (Python)"]
    A[AISHE, NIRF, JoSAA files] --> B[Clean + fuzzy match]
    B --> C[LightGBM quantile models]
    C --> D[Processed CSVs + model report]
  end
  D -->|npm run db:seed| DB[(PostgreSQL)]
  subgraph Web["Next.js 16 (App Router)"]
    P[Public pages<br/>SSR + SEO] --- S[Student area]
    S --- K[College desk]
    K --- M[Admin console]
    X[Server actions + API routes]
  end
  Web <-->|Prisma 7| DB
  X <-->|orders, HMAC-verified webhooks| R[Razorpay]
  Web <-->|OAuth| G[Google sign-in]
```

## Tech stack

| Layer | Choice |
|---|---|
| Web | Next.js 16 (App Router, server actions), React 19, TypeScript 6, Tailwind CSS 4 |
| Data | PostgreSQL 16, Prisma 7 with the `pg` driver adapter |
| Auth | Auth.js 5 with Google sign-in and database sessions |
| Validation | Zod 4 on every server action |
| Payments | Razorpay orders, checkout signature and webhook verification |
| ML and data | Python 3.11+, pandas, RapidFuzz, LightGBM, SciPy |
| Quality | ESLint, Vitest, Playwright, GitHub Actions |

---

## Run it locally

You need **Node.js 22** and **Docker Desktop** (or PostgreSQL 15+).

**Windows, one command:** double-click `start-seatwise.bat`, or run it from `cmd`. It starts the database container, installs packages, creates the tables, loads the public data once, and opens http://localhost:3000.

**Any OS, step by step:**

```bash
docker compose up -d                 # PostgreSQL on localhost:5432
cp .env.example .env                 # then fill in the values below
npm install                          # also generates the Prisma client
npx prisma db push                   # create the tables
npm run db:seed                      # load the public data (about a minute; safe to re-run)
npm run dev                          # http://localhost:3000
```

| Variable | What to put |
|---|---|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/seatwise` with Docker |
| `AUTH_SECRET` | Output of `npx auth secret` |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | A Google OAuth web client. Redirect URI: `http://localhost:3000/api/auth/callback/google` |
| `ADMIN_EMAILS` | The Gmail address that should be the admin |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay test keys (`rzp_test_…`). Colleges cannot buy credits without them. |
| `RAZORPAY_WEBHOOK_SECRET` | Needed in production |
| `FIELD_ENCRYPTION_KEY` | 32 random bytes, base64 (`openssl rand -base64 32`). Encrypts phone numbers. Set it once and keep it safe. Then run `npm run privacy:encrypt` once to encrypt numbers saved earlier. |
| `RESEND_API_KEY` or `SMTP_URL`, plus `EMAIL_FROM` | Needed for parent approval emails. `SMTP_URL` works with a Gmail app password. Without either, the student is told the email could not be sent. |

### Demo mode

For showing Seatwise to people without real users yet:

```bash
npm run demo:on                                   # 500 sample students, 20 sample colleges with credits and activity
npm run demo:on -- --college you.other@gmail.com  # make that (signed-in) account a demo college's admissions officer
npm run demo:on -- --student you@gmail.com        # let demo colleges see your (onboarded) student account; sends it two shortlists
npm run demo:off                                  # delete every demo row; real data is untouched
```

The demo is deterministic and builds in about two seconds. It has 500 students across all six streams (212 wrote an About me), and 20 colleges in 14 states across engineering, medicine, pharmacy, commerce, law, design, agriculture and hospitality, government, aided and private. Those colleges have bought 30 credit packs (₹1,31,500 of sample payments), sent about 860 shortlists and offers, and opened about 290 contacts.

It is kept fully apart from real data:
- Demo rows are flagged.
- Real colleges never see demo students.
- Demo emails use the reserved `.invalid` domain.
- Demo payments never count as Razorpay revenue; the admin console shows them under a separate "Demo marketplace" switch.
- Demo offers never train the real acceptance model.

### Trying every role

Each Google account has one role, so use three:

1. **Admin:** the Gmail in `ADMIN_EMAILS`.
2. **College:** sign in, choose "I work at a college", claim an institution; the admin approves it. Or use `demo:on -- --college`.
3. **Student:** sign in, choose "I am a student", and finish onboarding.

Buy credits in Razorpay test mode with UPI ID `success@razorpay` or a test card.

## Tests

```bash
npm run lint && npm run typecheck && npm test   # ESLint, TypeScript, 42 unit tests
npm run build && npm start                      # in one terminal
npm run demo:on && npm run test:e2e             # in another: 27 browser tests on your local database
```

The end-to-end suite creates signed-in test accounts directly in the database (Google sign-in cannot be automated), and removes them afterwards. It refuses to run against any database that is not local. It uses your installed Google Chrome; set `CHROME_PATH` to use another Chromium.

## Deploy (Vercel + Neon)

1. **Database:** create a Neon (or Supabase) Postgres database. From your machine, with `DATABASE_URL` pointing at it, run `npx prisma db push` and `npm run db:seed` once.
2. **App:** import the repository into Vercel. Set every variable from `.env.example`, with:
   - `AUTH_URL` and `NEXT_PUBLIC_SITE_URL` both set to `https://<your-domain>`;
   - the Neon pooled connection string as `DATABASE_URL`.
3. **Google:** add `https://<your-domain>/api/auth/callback/google` to the OAuth client's redirect URIs.
4. **Razorpay:** add the webhook `https://<your-domain>/api/payments/webhook` with events `payment.captured`, `order.paid` and `payment.failed`, and set `RAZORPAY_WEBHOOK_SECRET`. Switch to live keys after KYC.
5. **Email:** set `SMTP_URL` (a Gmail app password is enough) or verify a domain in Resend and set `RESEND_API_KEY`, then set `EMAIL_FROM`.

Uploaded documents are stored in Postgres, so no disk or object storage is needed. Before a public launch, publish a grievance officer contact on `/privacy` (`lib/brand.ts`) and have the terms reviewed.

## Data

Only public sources are used: the AISHE institution directory, NIRF rankings (2017–2025), JoSAA final-round opening and closing ranks (2016–2024), and the official notices of each entrance exam. See [`docs/DATA.md`](docs/DATA.md).

Exam dates change during the year. The admin edits them under **Admin → Exams and dates**, and students see the new date and a "last checked" stamp at once.

To rebuild the processed files from the source files:

```bash
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r ml/requirements.txt
python ml/pipeline/build_data.py --pack <path-to-source-dataset-folder>
python ml/models/train_all.py
cp ml/reports/cutoff_model.json lib/data/
npm run db:seed
```

## Project layout

```
app/(site)       public pages: home, colleges, exams, courses, rankings, cut-offs, rank check, methods, privacy
app/me           student area           app/desk   college admissions desk          app/admin   admin console
app/actions      server actions (student, desk, admin, messages, guardian)
app/api          consent, intent events, payments (order, verify, webhook), data export, document viewer
lib/exams.ts     exam eligibility, timelines and "exams you can still take"
lib/guide.ts     the Home page's next step and Plan B
lib/score.ts     Seatwise Score (marks first, then the best comparable exam)
lib/recommend    admission chance, Top 5, fit, college search
lib/intent       Intent Engine (decayed interest, cookie consent)
lib/yield*.ts    offer-acceptance model
lib/payments     Razorpay helpers and idempotent fulfilment
prisma           schema, seed, demo mode
ml               data pipeline and the admission-chance model
tests, e2e       Vitest unit tests and Playwright end-to-end tests
docs             product write-up, technical notes, data sources, project report
```

## Author

**Sai Pavani V** — B.Tech, School of Computing and Data Science, Sai University, Chennai. Built as the CDS 421 mini project. The project report is in [`docs/`](docs/).
