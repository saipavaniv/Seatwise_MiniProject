import type { Metadata } from "next";

import cutoff from "@/lib/data/cutoff_model.json";
import { HALF_LIFE_DAYS } from "@/lib/intent/engine";
import { db } from "@/lib/db";
import { fmtInt, fmtPct } from "@/lib/utils";

export const metadata: Metadata = { title: "Data and methods", description: "The public datasets behind Seatwise and how admission chances, scores and interest signals are computed and tested." };

export default async function Methodology() {
  const imports = await db.datasetImport.findMany({ orderBy: { id: "asc" } });
  const last = cutoff.backtests.at(-1)!;
  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <div className="eyebrow">Data and methods</div>
      <h1 className="mt-2 display text-[34px] font-medium">Where every number comes from</h1>
      <div className="prose-sw mt-6">
        <p>Seatwise labels every figure by how we know it: <strong>Official</strong> (a government publication), <strong>Forecast</strong> (our model), <strong>Reported by college</strong>, or, for a student&apos;s own records, <strong>Self-reported</strong>, <strong>Uploaded</strong> or <strong>Checked</strong>. There is no sample or placeholder data anywhere on the site.</p>

        <h2>Public datasets</h2>
        <ul>
          {imports.map((d) => <li key={d.id}><strong>{d.label}</strong>: {fmtInt(d.rows)} rows. {d.source}. {d.licence}.</li>)}
        </ul>
        <p>JoSAA institutes were matched to AISHE codes by name (token-sort similarity of 93 or more, after removing state names), and 30 hard cases were checked by hand. Seven JoSAA institutes have no AISHE match and are marked as such. Preparatory-list ranks are left out because they are on a different scale.</p>
        <p>What we do not have: verified fees and placements for most colleges, and JoSAA 2025. Fees appear only when a verified college enters them, labelled as such.</p>

        <h2>Admission chance</h2>
        <p>For each programme, quota, category and seat pool we model next year&apos;s closing rank as log-normal. The centre is last year&apos;s closing rank. The spread is learned by a LightGBM quantile model (10th and 90th percentiles of the year-on-year change) from the programme&apos;s history, its type, branch and category, then scaled by one factor tuned on a back-test.</p>
        <p>We first tried to predict the closing rank itself. In rolling back-tests for 2022, 2023 and 2024, &ldquo;same as last year&rdquo; was more accurate every time (median error {fmtPct(last.point_error_naive, 1)} against {fmtPct(last.point_error_lightgbm, 1)} in 2024). Closing ranks move like a random walk, and year-wide shifts from new seats cannot be seen in the history. The learned spread, however, beat a fixed spread every year: log loss {last.logloss_learned_spread.toFixed(3)} against {last.logloss_constant_spread.toFixed(3)} in 2024. On 2024, predicted chances were off from what happened by {fmtPct(cutoff.admit_ece_2024, 1)} on average.</p>
        <p>Safe means 80% or more, Target 40–80%, Reach 10–40%. The top five are two Safe, two Target and one Reach, one per institution, ordered by fit with the courses and states you chose and the courses you have looked at. Nothing a college pays for is read by this code.</p>

        <h2>Seatwise Score</h2>
        <p>A 0–100 summary colleges use to find students: 60% JEE Main standing (100 × e<sup>−rank/150,000</sup>), 25% Class 12 percentage, 10% evidence (uploaded or checked scorecards), 5% profile completeness. Predicted ranks do not count. The score never changes which colleges we suggest to you.</p>

        <h2>Intent Engine</h2>
        <p>With your permission, we keep a first-party cookie and record the colleges and courses you look at, weighted by what each action says about interest (view 1, filter 2, rank check 3, compare 4, save 5, visit the college website 8). Scores fade with a {HALF_LIFE_DAYS}-day half-life, so a new interest takes over within about two weeks. When you sign in, this browser&apos;s history joins your account, and onboarding asks whether our guess about your courses is right.</p>
        <p>We measure it on real accounts: for students who also told us their courses, how often the top inferred course is one they chose. Colleges never see raw events: only a High, Medium or Low interest band, and only for students who chose to be discoverable. It is off for anyone under 18 until a parent or guardian approves.</p>

        <h2>Offer acceptance</h2>
        <p>When a college composes an offer, Seatwise estimates the chance it is accepted with a logistic regression learned from offers students have actually answered on Seatwise: institute type, whether the course matches what the student wants, home state, scholarship, fee above the student&apos;s budget, and rank margin. Offers already in the student&apos;s wallet compete for the same &ldquo;yes&rdquo;. The model is refitted every hour and stays switched off until 40 offers have been answered, so colleges never see a number that is not grounded in real behaviour.</p>

        <h2>Reproduce it</h2>
        <p><code>python ml/pipeline/build_data.py</code>, then <code>python ml/models/train_all.py</code>, then <code>npm run db:seed</code>. Reports are in <code>ml/reports</code>.</p>
      </div>
    </div>
  );
}
