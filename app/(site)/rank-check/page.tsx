import type { Metadata } from "next";

import { RankExplorer, type ExplorerRow } from "@/components/public/rank-explorer";
import { RankForm } from "@/components/public/rank-form";
import { Notice, Prov } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";
import { optionalUser } from "@/lib/auth/guards";
import { recordIntent } from "@/lib/intent/server";
import { BRANCH_FAMILIES, CATEGORIES } from "@/lib/recommend/branches";
import { admitChance } from "@/lib/recommend/chance";
import { matchesFor } from "@/lib/recommend/match";

export const metadata: Metadata = {
  title: "JEE Main rank check: Safe, Target and Reach options",
  description: "Enter your JEE Main rank to see JoSAA programmes where you are safe, a fair bet, or a reach, based on official closing ranks 2016–2024.",
};

type SP = Record<string, string | undefined>;

export default async function RankCheck({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const rank = Number(sp.rank);
  const valid = Number.isFinite(rank) && rank >= 1 && rank <= 1_500_000;
  const cat = CATEGORIES.includes(sp.cat as (typeof CATEGORIES)[number]) ? sp.cat! : "OPEN";
  const pool = sp.pool === "Female" ? "Female" : "Neutral";

  let rows: ExplorerRow[] = [];
  if (valid) {
    const all = await matchesFor({
      rankMain: rank, categoryRank: Number(sp.crank) || null, rankAdvanced: Number(sp.adv) || null, category: cat, gender: pool, homeState: sp.state || null,
    });
    // Keep everything the slider could turn into a Reach (rank up to 50% better).
    rows = all
      .filter((m) => admitChance(m.rankUsed * 0.5, m.lastClosing, m.sigma) >= 0.1)
      .map(({ chance: _c, band: _b, programme: _p, ...m }) => m);
    const user = await optionalUser();
    await recordIntent("predict", { userId: user?.id }).catch(() => false);
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="eyebrow">Rank check</div>
      <h1 className="mt-2 display text-[30px] font-medium">Where your rank can take you</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted leading-relaxed">
        Every chance below comes from the official JoSAA final-round closing ranks. We centre the 2025 estimate on the 2024 closing rank and use a model of how
        much each programme moves from year to year. <Prov kind="forecast" className="ml-1" />
      </p>
      <div className="mt-6 rounded-lg border border-rule p-4">
        <RankForm compact defaults={sp} />
      </div>
      <div className="mt-6">
        {!valid ? (
          <Notice title="Enter your rank to begin">Your JEE Main common rank list (CRL) rank. Add your category rank and JEE Advanced rank under the form for reserved and IIT seats.</Notice>
        ) : rows.length === 0 ? (
          <Notice title="No JoSAA programmes in range">At this rank, JoSAA seats are unlikely. State counselling (for example MHT CET) and private universities are the next places to look.</Notice>
        ) : (
          <>
            {!sp.state ? <div className="mb-4"><Notice tone="accent">Add your home state: NIT seats are split into home-state and other-state quotas, so your options change with it.</Notice></div> : null}
            <RankExplorer rows={rows} families={BRANCH_FAMILIES.map((f) => f.key)} />
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-rule bg-wash p-5">
              <div>
                <div className="font-semibold">Save this and let colleges make you offers</div>
                <div className="text-sm text-muted">Your profile stays anonymous until you accept an offer and choose what to share.</div>
              </div>
              <ButtonLink href="/signin?intent=student">Create my profile</ButtonLink>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
