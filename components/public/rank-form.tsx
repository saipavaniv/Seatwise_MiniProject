import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { CATEGORIES, STATES } from "@/lib/recommend/branches";

/** Plain GET form: works without JavaScript, and the result page is shareable. */
export function RankForm({ defaults = {}, compact = false }: { defaults?: Record<string, string | undefined>; compact?: boolean }) {
  return (
    <form action="/rank-check" method="get" className={compact ? "grid gap-3 md:grid-cols-[1fr_1fr_1fr_1fr_auto] md:items-end" : "grid gap-4"}>
      <Field label="JEE Main rank (CRL)">
        <Input name="rank" type="number" min={1} max={1500000} required placeholder="e.g. 18450" defaultValue={defaults.rank} inputMode="numeric" />
      </Field>
      <div className={compact ? "contents" : "grid grid-cols-2 gap-3"}>
        <Field label="Category">
          <Select name="cat" defaultValue={defaults.cat ?? "OPEN"}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c === "OBC-NCL" ? "OBC (NCL)" : c}</option>
            ))}
          </Select>
        </Field>
        <Field label="Seat pool">
          <Select name="pool" defaultValue={defaults.pool ?? "Neutral"}>
            <option value="Neutral">Gender-neutral</option>
            <option value="Female">Female (also neutral)</option>
          </Select>
        </Field>
      </div>
      <Field label="Home state">
        <Select name="state" defaultValue={defaults.state ?? ""}>
          <option value="">Select state</option>
          {STATES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      </Field>
      {!compact ? (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted">More: category rank, JEE Advanced rank</summary>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="Category rank" hint="For reserved seats">
              <Input name="crank" type="number" min={1} defaultValue={defaults.crank} />
            </Field>
            <Field label="JEE Advanced rank" hint="For IIT seats">
              <Input name="adv" type="number" min={1} defaultValue={defaults.adv} />
            </Field>
          </div>
        </details>
      ) : null}
      <Button type="submit" size={compact ? "md" : "lg"}>{compact ? (defaults.rank ? "Update" : "Show options") : "Show my options"}</Button>
    </form>
  );
}
