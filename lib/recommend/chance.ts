/**
 * Admission chance from a forecast band.
 * The 2025 closing rank is modelled as log-normal: centre = 2024 closing rank, spread σ learned per
 * programme by the quantile model (ml/models/train_all.py). P(admit) = P(closing rank ≥ your rank).
 * Back-tested on 2024: Brier 0.087, calibration error 1.7% (ml/reports/cutoff_model.json).
 */
export function normalCdf(z: number) {
  // Abramowitz–Stegun 7.1.26, |error| < 1.5e-7
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

export function admitChance(rank: number, centre: number, sigma: number) {
  if (rank <= 0 || centre <= 0) return 0;
  return normalCdf((Math.log(centre) - Math.log(rank)) / Math.max(sigma, 0.03));
}

export type Band = "safe" | "target" | "reach";
export function bandOf(p: number): Band | null {
  if (p >= 0.8) return "safe";
  if (p >= 0.4) return "target";
  if (p >= 0.1) return "reach";
  return null;
}

/** "Your rank needs to improve to about X for a 50% chance" — the rank-to-seat simulator's inverse. */
export function rankForChance(p: number, centre: number, sigma: number) {
  // invert: ln r = ln c − z σ
  const z = inverseNormal(p);
  return Math.round(Math.exp(Math.log(centre) - z * sigma));
}

function inverseNormal(p: number): number {
  // Acklam's approximation
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const q = Math.min(Math.max(p, 1e-6), 1 - 1e-6);
  if (q < 0.02425) {
    const r = Math.sqrt(-2 * Math.log(q));
    return (((((c[0]! * r + c[1]!) * r + c[2]!) * r + c[3]!) * r + c[4]!) * r + c[5]!) / ((((d[0]! * r + d[1]!) * r + d[2]!) * r + d[3]!) * r + 1);
  }
  if (q > 1 - 0.02425) return -inverseNormal(1 - q);
  const r = q - 0.5;
  const s = r * r;
  return ((((((a[0]! * s + a[1]!) * s + a[2]!) * s + a[3]!) * s + a[4]!) * s + a[5]!) * r) / (((((b[0]! * s + b[1]!) * s + b[2]!) * s + b[3]!) * s + b[4]!) * s + 1);
}
