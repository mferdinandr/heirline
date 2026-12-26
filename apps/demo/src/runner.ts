import { SCENARIOS, freshShared } from "./scenarios.js";
import type { World } from "./world.js";

export interface ScenarioResult { id: number; name: string; pass: boolean; error?: string; attempts: number }

/**
 * Runs the nine scenarios in order and reports each. A scenario that fails is retried only when `retries` > 0
 * (testnet can hiccup); scenarios depend on earlier state, so after a final failure the rest still run and will
 * most likely fail too, which is shown honestly rather than hidden.
 */
export async function runSuite(w: World, o: { retries?: number; log?: (l: string) => void } = {}): Promise<ScenarioResult[]> {
  const log = o.log ?? ((l) => console.log(l));
  const shared = freshShared();
  log(`Heirline demo (${w.mode}).`);
  for (const l of w.labels) log(`  [${l}]`);
  const results: ScenarioResult[] = [];
  for (const s of SCENARIOS) {
    let attempts = 0;
    let error: string | undefined;
    for (let i = 0; i <= (o.retries ?? 0); i++) {
      attempts++;
      try {
        await s.run(w, shared);
        error = undefined;
        break;
      } catch (e) {
        error = (e as Error).message;
        if (i < (o.retries ?? 0)) await new Promise((r) => setTimeout(r, 2000 * 2 ** i));
      }
    }
    results.push({ id: s.id, name: s.name, pass: error === undefined, error, attempts });
    log(`${error === undefined ? "PASS" : "FAIL"} ${s.id}. ${s.name}${error ? `\n     ${error.split("\n")[0]}` : ""}`);
  }
  const failed = results.filter((r) => !r.pass);
  log(failed.length === 0 ? `All ${results.length} scenarios passed (${w.mode}).` : `${failed.length} of ${results.length} scenarios FAILED: ${failed.map((f) => f.id).join(", ")}`);
  return results;
}
