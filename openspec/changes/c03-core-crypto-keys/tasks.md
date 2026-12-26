## 1. Package setup

- [ ] 1.1 Scaffold `packages/core` with TypeScript, vitest, strict lint
- [ ] 1.2 Define `MlDsa65` interface and wrap the library chosen in c02

## 2. Keys and phrase

- [ ] 2.1 Implement seed generation and 24-word encoding/decoding with checksum
- [ ] 2.2 Implement HKDF per-role per-shard derivation
- [ ] 2.3 Tests: determinism, separation, round trip, bad checksum

## 3. Commitments and digests

- [ ] 3.1 Implement owner hash and heir commitment
- [ ] 3.2 Implement XDR digest builder with frozen domain strings
- [ ] 3.3 Implement sign/verify helpers
- [ ] 3.4 Tests for all scenarios above

## 4. Golden vectors

- [ ] 4.1 Generate `testdata/vectors.json` (seed, keys hash, commitment, digest, signature)
- [ ] 4.2 Add test that fails if any vector changes
- [ ] 4.3 Register `verify-core-crypto` in Makefile

## 5. Regression gate

- [ ] 5.1 Run `make verify-core-crypto` and fix until green
- [ ] 5.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [ ] 5.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [ ] 5.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c03-core-crypto-keys --strict`
