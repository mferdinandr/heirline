import { describe, expect, it } from "vitest";
import { lintCopy } from "../src/index.js";

describe("copy lint (unit)", () => {
  it("flags every banned claim", () => {
    for (const bad of ["We are the First on Stellar", "100% quantum-proof", "fully anonymous", "untraceable", "a mixer", "our pool", "mainnet ready", "guaranteed secure", "replaces a will"]) {
      expect(lintCopy(bad).length, bad).toBeGreaterThan(0);
    }
  });
  it("allows the honest wording", () => {
    for (const ok of ["private entry via Stellar Private Payments (Nethermind), unaudited", "funds held in an ML-DSA-controlled vault", "breaks the direct link between owner wallet and inheritance", "we did not find this combination on Stellar"]) {
      expect(lintCopy(ok), ok).toEqual([]);
    }
  });
});
