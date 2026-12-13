import { PageHeader, Panel } from "@/components/ui/bits";
import { Table, Td, Th } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/guards";
import cutoff from "@/lib/data/cutoff_model.json";
import { db } from "@/lib/db";
import { fmtDateTime, fmtInt, fmtPct } from "@/lib/utils";
import { FEATURES } from "@/lib/yield";
import { acceptanceModel, MIN_OFFERS } from "@/lib/yield-model";

export default async function DataAdmin() {
  await requireRole("admin", "/admin/data");
  const [imports, { model, answered }] = await Promise.all([db.datasetImport.findMany({ orderBy: { id: "asc" } }), acceptanceModel()]);
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Datasets and models" title="Where every number comes from" description="Imported public datasets, the models built on them, and their back-test results. Re-run with python ml/pipeline/build_data.py, python ml/models/train_all.py, then npm run db:seed." />
      <Panel title="Imported datasets" pad={false}>
        <Table><thead><tr><Th>Dataset</Th><Th className="text-right">Rows</Th><Th>Source</Th><Th>Licence</Th><Th>Imported</Th></tr></thead>
          <tbody>{imports.map((d) => <tr key={d.id}><Td className="font-medium">{d.label}</Td><Td className="num text-right">{fmtInt(d.rows)}</Td><Td className="text-xs text-muted">{d.source}</Td><Td className="text-xs">{d.licence}</Td><Td className="text-xs text-muted">{fmtDateTime(d.importedAt)}</Td></tr>)}</tbody>
        </Table>
      </Panel>
      <Panel title="Admission-chance model · rolling back-tests" pad={false}>
        <Table>
          <thead><tr><Th>Test year</Th><Th className="text-right">Rows</Th><Th className="text-right">Point error, last year&apos;s rank</Th><Th className="text-right">Point error, LightGBM</Th><Th className="text-right">Log loss, learned spread</Th><Th className="text-right">Log loss, fixed spread</Th></tr></thead>
          <tbody>{cutoff.backtests.map((b) => <tr key={b.year}><Td>{b.year}</Td><Td className="num text-right">{fmtInt(b.rows)}</Td><Td className="num text-right font-semibold">{fmtPct(b.point_error_naive, 1)}</Td><Td className="num text-right">{fmtPct(b.point_error_lightgbm, 1)}</Td><Td className="num text-right font-semibold">{b.logloss_learned_spread.toFixed(3)}</Td><Td className="num text-right">{b.logloss_constant_spread.toFixed(3)}</Td></tr>)}</tbody>
        </Table>
        <p className="px-4 py-3 text-xs leading-relaxed text-muted">{cutoff.why_not_forecast_the_rank} So the centre stays at last year&apos;s closing rank and LightGBM predicts the spread. 2024 calibration error {fmtPct(cutoff.admit_ece_2024, 1)}, Brier {cutoff.admit_brier_2024}, spread multiplier k = {cutoff.spread_multiplier_k}.</p>
      </Panel>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Calibration, 2024" pad={false}>
          <Table><thead><tr><Th>Predicted</Th><Th className="text-right">Mean predicted</Th><Th className="text-right">Observed</Th><Th className="text-right">n</Th></tr></thead>
            <tbody>{cutoff.reliability_2024.map((r) => <tr key={r.bin}><Td className="font-mono text-xs">{r.bin}</Td><Td className="num text-right">{fmtPct(r.predicted)}</Td><Td className="num text-right">{fmtPct(r.observed)}</Td><Td className="num text-right text-muted">{fmtInt(r.n)}</Td></tr>)}</tbody>
          </Table>
        </Panel>
        <Panel title="Offer-acceptance model · learned from real offers" pad={false}>
          {model ? (
            <>
              <Table><thead><tr><Th>Feature (standardised)</Th><Th className="text-right">Weight</Th></tr></thead>
                <tbody>{FEATURES.map((f, i) => <tr key={f}><Td className="font-mono text-xs">{f}</Td><Td className="num text-right">{model.w[i]!.toFixed(3)}</Td></tr>)}</tbody>
              </Table>
              <p className="px-4 py-3 text-xs text-muted">Logistic regression on {model.n} answered offers ({model.positives} accepted), AUC {model.auc ?? "—"}, refitted hourly. A positive weight raises the chance of acceptance.</p>
            </>
          ) : (
            <p className="px-4 py-5 text-sm text-muted">Not trained yet: needs {MIN_OFFERS} answered offers with both accepts and declines ({answered} so far). Until then colleges see no prediction.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
