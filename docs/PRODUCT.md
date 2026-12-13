# Seatwise: product write-up

## The problem

Every year, lakhs of students finish Class 12 and must choose a course, decide which entrance exams to write, and pick colleges, usually at seventeen and with patchy information. Three problems sit on top of each other.

1. **What is open to me?** Eligibility rules (marks, stream, category) and dates are spread across 20+ exam websites. Most "predictors" only ask for a JEE rank, which leaves out Commerce, Arts, Biology and Vocational students, and students with modest marks.
2. **What should I do next?** Students rarely get one clear next step, or a fallback when marks are low or nobody calls.
3. **Who is calling me?** Large portals sell enquiry leads to colleges. Students fill one form and then get calls from institutions they never chose, with no record of who has their number.

Colleges have the mirror problem. They pay for lead lists full of students who never asked to hear from them, so most calls go nowhere.

## Who it is for

| User | Job to be done | What they get |
|---|---|---|
| Student (and parent), any stream | Know what my marks open up, what to do next, and choose who may contact me | Exam eligibility and dates, course guides, colleges per course, a next step and a Plan B, JoSAA chances for JEE students, shortlists and offers, consent receipts, a list of who has my details |
| College admissions team | Reach students who fit our courses and want to hear from us | Anonymous profiles with an About me, free shortlists and offers, predicted acceptance, pay-per-yes contacts |
| Seatwise operator | Keep the marketplace trustworthy and earning | Approvals, document checks, ledger, Respect Scores, audit log |

## How it works

1. **Profile in four steps.** Marks and stream, exams (only those open to the stream, with each exam's marks rule checked), courses (the first is the main choice; mixed fields are fine), and visibility, with an optional 300-character anonymous "About me".
2. **Home.** Where the student is, the one thing to do next, shortlists and offers, a Plan B when marks are low or nobody has written for 21 days, colleges for each chosen course in its own tab, and exams with live dates. JEE students also see JoSAA chances (Safe, Target, Reach) with the closing rank behind each.
3. **Intent Engine.** After cookie consent, the pages a visitor views become decayed interest scores, joined to the account at sign-in.
4. **Colleges search anonymously.** They see marks band, stream, exams, courses, home state, score, the About me and whether the student saved their college. They never see category (sensitive), names or contact details.
5. **Shortlist or offer.** A shortlist says "we would like to know more about you"; an offer adds a seat, fee and scholarship. Both are free for the college and capped.
6. **The student decides.** "Yes, share my details": the student picks the fields and the duration, and a consent receipt is issued. Or declines, at no cost to anyone.
7. **Unlock.** The college spends one Connect Credit. The student is notified with the college's name, the time and the fields opened. Chat opens.
8. **Accountability.** The student rates the contact as helpful, pushy or spam. If the student withdraws within 48 hours, the credit returns.

A student can also turn on **open profile**, which lets verified colleges that match their preferences unlock without an offer. They are still notified every time. This is the "click to buy five students" flow colleges asked for, kept inside the student's own consent.

## Business model

Connect Credits, bought through Razorpay:

| Pack | Credits | Price | Per contact |
|---|---|---|---|
| Starter | 5 | ₹1,000 | ₹200 |
| Growth | 25 | ₹4,500 | ₹180 |
| Season | 100 | ₹15,000 | ₹150 |

- **Revenue comes only from a student who said yes.** That makes the lead worth more to the college than a bought list, and it is defensible under the DPDP Act.
- **Free for colleges:** sending offers, and a public page with official facts plus their own fees and scholarships. That gets them onto the platform.
- **Never for sale:** ranking. The recommendation code cannot import payment code, and a lint rule enforces it.

**Unit economics to watch:** credits used per credit sold; the acceptance rate (offers accepted divided by offers sent); unlocks per accepted offer; the credit-back rate; and the share of contacts rated helpful.

## Guardrails (the "trust layer")

| Guardrail | Why |
|---|---|
| Consent per college, per field, with an expiry; a receipt for each | DPDP Act ss.6–7 require consent that is specific and can be withdrawn |
| Under-18s: no tracking and not discoverable until a guardian approves by email link | DPDP Act s.9 and the DPDP Rules 2025 |
| Each college may send 100 offers per 7 days; each student holds at most 10 open offers | Stops spray-and-pray; keeps the wallet worth reading |
| Respect Score: helpful share of rated contacts; below 60% with 5 or more ratings, new offers pause | Students police quality; good colleges benefit |
| 48-hour credit-back | Lowers the college's risk and keeps students' "no" cheap |
| Append-only ledger; balance is the sum; advisory lock on spending; unique (reason, ref) | No double charge; payments are auditable |
| Data provenance label on every figure | Facts stay distinguishable from forecasts and claims |

## Models, and what they honestly show

| Model | Data | Result |
|---|---|---|
| Admission chance: last year's closing rank as centre, LightGBM-learned spread | JoSAA 2016–2024, real | Rolling back-tests 2022–24: the learned spread beats a fixed spread every year (2024 log loss 0.280 against 0.338). Calibration error on 2024 is 1.8%. |
| Point forecast of the closing rank (tried, rejected) | Same | Worse than "same as last year" in all three back-tests (11.9% against 10.2% error in 2024). Closing ranks move like a random walk. |
| Intent Engine, decayed interest | Real browsing by consenting users | Accuracy measured live in Admin: how often the top inferred course is one the student chose |
| Offer acceptance | Real answered offers on Seatwise | Logistic regression refitted hourly; switched off until 40 offers have been answered, so no ungrounded numbers |

The rejected model is part of the story. Knowing when ML does not beat a simple baseline, and moving it to the part of the problem where it does help (uncertainty), is a product decision as much as a technical one.

## Metrics we would track (north star: contacts rated helpful per week)

| Funnel stage | Metrics |
|---|---|
| Acquisition | Rank checks, sign-up rate, consent rate for personalisation |
| Activation | Onboarding completion; discoverable share; profiles with an uploaded scorecard |
| Marketplace | Offers per college per week; acceptance rate; time to first offer; unlocks per accepted offer |
| Revenue | Credits sold, credits used, average revenue per college, credit-back rate |
| Trust | Helpful-rating share; withdrawals; spam reports; colleges paused |

## What is next

- JoSAA 2025 import, and state counselling data (MHT CET) for private and state colleges.
- Email (Resend) and SMS (MSG91) notifications. In-app notifications exist now.
- Document checks via DigiLocker, instead of manual review.
- "Ask with sources": answering questions from official notices, with citations.
- A season dashboard for colleges, with seat-fill forecasts from offer and acceptance curves.
