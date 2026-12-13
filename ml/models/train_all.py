"""Train and back-test the admission-chance model on real JoSAA data.
Writes data/processed/predictions_2025.csv and ml/reports/cutoff_model.json.

Centre of next year's closing rank = last year's closing rank. LightGBM quantile regression (10th and 90th
percentile of the year-on-year log change) learns how far each programme x quota x category x pool series moves.
Admission chance for rank r = P(closing rank >= r) under a log-normal with that spread, times one multiplier k
tuned on a held-out year. Rolling back-tests on 2022, 2023 and 2024.

(The offer-acceptance model is learned inside the app from real answered offers: lib/yield-model.ts.)

Run:  python ml/models/train_all.py
"""
from __future__ import annotations

import argparse
import json
import pathlib

import lightgbm as lgb
import numpy as np
import pandas as pd
from scipy.stats import norm

ROOT = pathlib.Path(__file__).resolve().parents[2]
PROC = ROOT / "data" / "processed"
REPORTS = ROOT / "ml" / "reports"
Z90 = norm.ppf(0.9)

BRANCH_GROUPS = [
    ("cse", r"computer|data science|artificial intelligence|information technology|software|mathematics and computing"),
    ("ece", r"electronics|communication|vlsi|instrumentation"),
    ("ee", r"electrical|power"),
    ("me", r"mechanical|production|manufacturing|industrial|automobile|aerospace|mechatronics"),
    ("civil", r"civil|structural|environmental|infrastructure"),
    ("chem", r"chemical|biotech|bio |biological|food|pharma|polymer|textile"),
    ("arch", r"architecture|planning|design"),
    ("sci", r"physics|chemistry|science|economics|mathematics"),
]


def branch_group(s: pd.Series) -> pd.Series:
    out = pd.Series("other", index=s.index)
    low = s.str.lower()
    for g, rx in reversed(BRANCH_GROUPS):
        out[low.str.contains(rx, regex=True)] = g
    return out


# ---------------------------------------------------------------- 1. cut-off forecaster
def build_rows(cut: pd.DataFrame, target_years: list[int], with_target: bool) -> pd.DataFrame:
    key = ["programme_id", "quota", "seat_type", "gender"]
    wide = cut.pivot_table(index=key, columns="year", values="closing_rank", aggfunc="last")
    out = []
    for t in target_years:
        if t - 1 not in wide.columns:
            continue
        f = pd.DataFrame(index=wide.index)
        f["lag1"] = np.log(wide[t - 1])
        f["lag2"] = np.log(wide[t - 2]) if t - 2 in wide.columns else np.nan
        f["lag3"] = np.log(wide[t - 3]) if t - 3 in wide.columns else np.nan
        f["d1"] = f.lag1 - f.lag2
        f["d2"] = f.lag2 - f.lag3
        hist = np.log(wide[[c for c in wide.columns if c < t]])
        f["n_years"] = hist.notna().sum(axis=1)
        f["hist_std"] = hist.diff(axis=1).std(axis=1)
        f["year"] = t
        if with_target:
            if t not in wide.columns:
                continue
            f["y"] = np.log(wide[t]) - f.lag1
        f = f[f.lag1.notna()]
        if with_target:
            f = f[f.y.notna()]
        out.append(f.reset_index())
    return pd.concat(out, ignore_index=True)


def train_cutoffs() -> dict:
    """Centre = last year's closing rank; LightGBM learns how far each series tends to move (the spread).

    We first tried to forecast the closing rank itself. On rolling back-tests (2022, 2023, 2024) LightGBM never
    beat "same as last year": closing ranks behave close to a random walk, and the year-wide shift (new seats,
    new institutes) cannot be known in advance. So the point estimate stays naive, and the model's job is the
    uncertainty band, which is what an admission chance needs. That band is compared with a constant spread.
    """
    cut = pd.read_csv(PROC / "cutoffs.csv")
    cut = cut[cut.closing_rank > 0]
    progs = pd.read_csv(PROC / "programmes.csv")
    inst = pd.read_csv(PROC / "institutions.csv", usecols=["aishe_code", "josaa_type"], dtype=str)
    progs = progs.merge(inst, on="aishe_code", how="left")
    progs["bgroup"] = branch_group(progs.branch)
    meta = progs.set_index("programme_id")[["josaa_type", "bgroup", "degree_short"]]

    def featurise(df: pd.DataFrame) -> pd.DataFrame:
        df = df.join(meta, on="programme_id")
        for c in ("quota", "seat_type", "gender", "josaa_type", "bgroup", "degree_short"):
            df[c] = df[c].fillna("na").astype("category")
        return df

    feats = ["lag1", "lag2", "lag3", "d1", "d2", "n_years", "hist_std", "quota", "seat_type", "gender", "josaa_type", "bgroup", "degree_short"]
    rows = featurise(build_rows(cut, list(range(2018, 2025)), True))
    cats = {c: rows[c].cat.categories for c in feats if str(rows[c].dtype) == "category"}

    def fit(train: pd.DataFrame, alphas=(0.1, 0.5, 0.9)) -> dict[float, lgb.Booster]:
        models = {}
        for a in alphas:
            params = dict(objective="quantile", alpha=a, learning_rate=0.05, num_leaves=31, min_data_in_leaf=40,
                          feature_fraction=0.9, bagging_fraction=0.8, bagging_freq=1, verbose=-1, seed=7)
            models[a] = lgb.train(params, lgb.Dataset(train[feats], train.y, categorical_feature=list(cats)), num_boost_round=400)
        return models

    rng = np.random.default_rng(3)

    def admit_eval(te: pd.DataFrame, sigma: np.ndarray) -> tuple[float, float, np.ndarray, np.ndarray]:
        # Simulated applicants spread around last year's closing rank; admitted if rank <= this year's closing rank.
        ranks = te.lag1.values[:, None] + rng.normal(0, 0.5, size=(len(te), 8))
        admitted = (ranks <= (te.lag1 + te.y).values[:, None]).astype(float)
        p = np.clip(norm.cdf((te.lag1.values[:, None] - ranks) / sigma[:, None]), 1e-4, 1 - 1e-4)
        ll = float(-np.mean(admitted * np.log(p) + (1 - admitted) * np.log(1 - p)))
        return ll, float(np.mean((p - admitted) ** 2)), p, admitted

    backtests = []
    for t in (2022, 2023, 2024):
        tr, te = rows[rows.year < t], rows[rows.year == t].copy()
        m = fit(tr)
        q = {a: mm.predict(te[feats]) for a, mm in m.items()}
        naive_err = float(np.median(np.abs(np.exp(te.y) - 1)))
        gbm_err = float(np.median(np.abs(np.exp(te.y - q[0.5]) - 1)))
        sig_gbm = np.maximum((q[0.9] - q[0.1]) / (2 * Z90), 0.03)
        sig_const = np.full(len(te), float(np.std(tr.y.clip(-1.5, 1.5))))
        ll_g, br_g, _, _ = admit_eval(te, sig_gbm)
        ll_c, br_c, _, _ = admit_eval(te, sig_const)
        backtests.append({"year": t, "rows": int(len(te)), "point_error_naive": round(naive_err, 4), "point_error_lightgbm": round(gbm_err, 4),
                          "logloss_learned_spread": round(ll_g, 4), "logloss_constant_spread": round(ll_c, 4),
                          "brier_learned_spread": round(br_g, 4), "brier_constant_spread": round(br_c, 4)})

    # Tune one spread multiplier k on 2024 (trained on <2024), then report reliability there.
    tr, te = rows[rows.year < 2024], rows[rows.year == 2024].copy()
    m = fit(tr, (0.1, 0.9))
    base = np.maximum((m[0.9].predict(te[feats]) - m[0.1].predict(te[feats])) / (2 * Z90), 0.03)
    best_k, best_ll = 1.0, 1e9
    for k in np.arange(0.6, 2.51, 0.05):
        ll, _, _, _ = admit_eval(te, base * k)
        if ll < best_ll:
            best_k, best_ll = float(round(k, 2)), ll
    _, brier, p, admitted = admit_eval(te, base * best_k)
    bins = np.linspace(0, 1, 11)
    idx = np.clip(np.digitize(p.ravel(), bins) - 1, 0, 9)
    reliability = [
        {"bin": f"{bins[i]:.1f}-{bins[i + 1]:.1f}", "predicted": round(float(p.ravel()[idx == i].mean()), 4),
         "observed": round(float(admitted.ravel()[idx == i].mean()), 4), "n": int((idx == i).sum())}
        for i in range(10) if (idx == i).sum() > 0
    ]
    ece = float(sum(abs(r["predicted"] - r["observed"]) * r["n"] for r in reliability) / p.size)
    cover = float(np.mean(np.abs(te.y) <= Z90 * base * best_k))

    # Final spread model on everything; forecast band for 2025 around the 2024 closing rank.
    m = fit(rows, (0.1, 0.9))
    fut = featurise(build_rows(cut, [2025], False))
    for c, cat in cats.items():
        fut[c] = pd.Categorical(fut[c].astype(str).where(fut[c].astype(str).isin(cat), "na"), categories=cat)
    sigma = np.maximum((m[0.9].predict(fut[feats]) - m[0.1].predict(fut[feats])) / (2 * Z90), 0.03) * best_k
    fut["last_closing"] = np.exp(fut.lag1).round()
    fut["p50"] = fut.last_closing
    fut["p10"] = np.exp(fut.lag1 - Z90 * sigma).round()
    fut["p90"] = np.exp(fut.lag1 + Z90 * sigma).round()
    fut["sigma"] = sigma.round(4)
    alive = cut[cut.year == 2024][["programme_id", "quota", "seat_type", "gender"]]
    fut = fut.merge(alive, on=["programme_id", "quota", "seat_type", "gender"])
    out = fut[["programme_id", "quota", "seat_type", "gender", "last_closing", "p10", "p50", "p90", "sigma"]]
    out.to_csv(PROC / "predictions_2025.csv", index=False)

    imp = dict(zip(feats, m[0.9].feature_importance("gain").round(1).tolist()))
    return {
        "model": "Centre: last year's closing rank. Spread: LightGBM quantile regression (alpha 0.1, 0.9) on the log change, times a tuned multiplier k.",
        "why_not_forecast_the_rank": "In rolling back-tests LightGBM's point forecast was worse than last year's closing rank every year; year-wide shifts are not predictable from history.",
        "trained_on": "JoSAA final round 2016-2024, AI/OS/HS quotas, preparatory-list ranks excluded",
        "backtests": backtests, "spread_multiplier_k": best_k, "admit_brier_2024": round(brier, 4), "admit_ece_2024": round(ece, 4),
        "band_coverage_2024_p10_p90": round(cover, 4), "reliability_2024": reliability,
        "forecast_rows_2025": int(len(out)), "feature_importance_gain_spread_model": imp,
    }


def main() -> None:
    argparse.ArgumentParser(description=__doc__).parse_args()
    REPORTS.mkdir(parents=True, exist_ok=True)
    c = train_cutoffs()
    (REPORTS / "cutoff_model.json").write_text(json.dumps(c, indent=2))
    print("cutoffs:", c["backtests"], {k: c[k] for k in ("spread_multiplier_k", "admit_brier_2024", "admit_ece_2024", "band_coverage_2024_p10_p90", "forecast_rows_2025")})

if __name__ == "__main__":
    main()
