## 1. Package setup

- [x] 1.1 Scaffold `packages/core` with TypeScript, vitest, strict lint
- [x] 1.2 Define `MlDsa65` interface and wrap the library chosen in c02

## 2. Keys and phrase

- [x] 2.1 Implement seed generation and 24-word encoding/decoding with checksum
- [x] 2.2 Implement HKDF per-role per-shard derivation
- [x] 2.3 Tests: determinism, separation, round trip, bad checksum

## 3. Commitments and digests

- [x] 3.1 Implement owner hash and heir commitment
- [x] 3.2 Implement XDR digest builder with frozen domain strings
- [x] 3.3 Implement sign/verify helpers
- [x] 3.4 Tests for all scenarios above

## 4. Golden vectors

- [x] 4.1 Generate `testdata/vectors.json` (seed, keys hash, commitment, digest, signature)
- [x] 4.2 Add test that fails if any vector changes
- [x] 4.3 Register `verify-core-crypto` in Makefile

## 5. Regression gate

- [x] 5.1 Run `make verify-core-crypto` and fix until green
- [x] 5.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 5.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 5.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c03-core-crypto-keys --strict`
