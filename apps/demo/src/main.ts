import { join } from "node:path";
import { appendEvidence } from "./evidence.js";
import { offlineWorld } from "./offline.js";
import { runSuite } from "./runner.js";

const mode = process.argv[2] === "offline" ? "offline" : "testnet";
const world = mode === "offline" ? await offlineWorld() : await (await import("./testnet.js")).testnetWorld();
try {
  const results = await runSuite(world, { retries: 0 /* scenarios send transactions, so a blind retry would repeat them */ });
  if (mode === "testnet") {
    const file = join(import.meta.dirname, "../../../docs/evidence.md");
    console.log(`Evidence: ${appendEvidence(file, world)} row(s) appended to docs/evidence.md`);
  } else {
    console.log("Offline run: no evidence rows written (MOCK hashes are not evidence).");
  }
  process.exitCode = results.every((r) => r.pass) ? 0 : 1;
} finally {
  await world.close();
}
