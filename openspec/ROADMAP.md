# Heirline OpenSpec Roadmap

Apply in order with `/opsx:apply <change>`; archive each (`/opsx:archive`) only after its regression gate passes.

## Anti-regression rules (apply to every change)

1. **Additive only.** Later changes add functions, storage keys, modules, and exports. They never rename or
   change the meaning of what an earlier change shipped.
2. **Frozen surfaces** (owned by the change that introduces them):
   - ShardVault storage layout (all fields reserved in c04), function signatures, error codes, event names.
   - Digest domain strings and `core` serialization (golden test vectors from c03).
   - Plan-package schema version field (c08); new fields only via new version.
3. **Cumulative gate.** `make verify` runs every finished capability's tests. A change is done only when it is green.
   `make verify-<capability>` runs one capability.
4. **Contract ABI snapshot.** c04 creates `contracts/shard-vault/abi.snapshot.json`; CI fails if an existing entry
   changes. Additions require updating the snapshot in the same change (reviewed as additive).
5. **Golden vectors.** c03 commits fixed seed -> keys -> commitment -> digest vectors. Every later change that touches
   `core` re-runs them.
6. **No shared mutable fixtures.** Each change builds its own fixtures through public APIs of earlier changes.
7. **Evidence.** On-chain results go to `docs/evidence.md` (network, contract ID, tx hash, date). Never hand-write them.

## Order and dependencies

| # | Change | Depends on | Delivers |
|---|---|---|---|
| c01 | c01-bootstrap-workspace | none | Monorepo, toolchain pins, `make verify`, CI |
| c02 | c02-spike-feasibility | c01 | Evidence for the 6 untested assumptions, go/no-go notes |
| c03 | c03-core-crypto-keys | c01 | Seed, 24 words, ML-DSA keys per shard, commitments, digest, golden vectors |
| c04 | c04-shard-vault-core | c03 | ShardVault state, check_in, spend, set_heir, set_timing, rotate_owner, ABI snapshot |
| c05 | c05-shard-vault-claim | c04 | open_claim, finish_claim, cancellation, refresh, invariants 1-3, 5 |
| c06 | c06-shard-vault-guardians | c05 | set_guardians, delay_claim with cap |
| c07 | c07-vault-factory | c04 | Factory that deploys shards, no admin, no funds |
| c08 | c08-core-plan-package | c03 | Plan package, ML-KEM + AES-GCM, per-heir views |
| c09 | c09-core-privacy-scheduling | c03 | Shard splitting, denominations, jitter, privacy score |
| c10 | c10-pool-adapter | c02, c09 | SPP deposit/withdraw wrapper, note scanning |
| c11 | c11-relayer | c05, c07 | Fee-paying service, signed_at rules, randomized submission |
| c12 | c12-heir-onboarding | c07, c08, c11 | Invite link, heir commitments, shard creation |
| c13 | c13-keeper | c05, c11 | Reminders and refresh |
| c14 | c14-cli | c10, c11, c12 | create, fund, check-in, claim, recover from terminal |
| c15 | c15-recovery-plan-changes | c14 | Change heir/split, recover from 24 words, on-chain scan |
| c16 | c16-web-owner | c14 | Owner app |
| c17 | c17-web-heir | c14 | Heir app |
| c18 | c18-web-notary | c08, c14 | Notary verification and valuation report |
| c19 | c19-passkey-unlock | c16, c17 | Optional passkey PRF unlock (experimental) |
| c20 | c20-e2e-demo-suite | c06, c13, c15, c16, c17, c18 | One command runs all 9 demo scenarios on testnet |
| c21 | c21-release-evidence | c20 | Mainnet cycle, README, How to run, claims audit |

Parallelizable after c04: {c05->c06, c07}, {c08, c09}. Everything else is sequential.
