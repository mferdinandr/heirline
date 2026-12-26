# AGENTS.md

Guide for AI coding agents (and humans) working in this repo.

## What this is

Heirline: private, quantum-resistant crypto inheritance on Stellar. Built for the
**Stellar Hacks: Full Orbit** hackathon (DoraHacks).

```
Owner wallet -> Private pool (SPP) -> ML-DSA shard vaults -> Heirs
```

Each shard is a small Soroban vault for one heir, controlled by an ML-DSA-65 key.
The owner checks in periodically. If check-ins stop, an heir opens a claim; after a
grace period, vault control moves to the heir's ML-DSA key.

## Read first

1. `../heirline-source-of-truth.md` (outside this repo, in the parent folder; Indonesian).
   It holds the design, decisions, and what is verified vs untested. Where it conflicts with
   anything else, it wins, or ask the owner.
2. Skills in `.claude/skills/` (official Stellar dev skills, Apache-2.0, see `SOURCE.txt`).

| Task | Skill |
|---|---|
| Soroban contracts, tests, security | `stellar-smart-contracts` |
| ML-DSA verify (CAP-87), key custody, signing | `stellar-post-quantum` |
| Groth16 / ZK / privacy | `stellar-zk-proofs` |
| Web app, wallets, relayer, tx building | `stellar-dapp` |
| Reading chain data, events | `stellar-data` |
| Tokens, trustlines, SAC (EURC) | `stellar-assets` |
| Which SEP/CAP applies | `stellar-standards` |

## Toolchain (pinned by the hackathon)

Protocol 30 "Bell". Stellar CLI 30.0.1, `soroban-sdk` 30.0.0, JS SDK 17.4.0, Node >= 22.12.
Check `https://developers.stellar.org/docs/networks/software-versions` before upgrading.
Do not invent APIs: Stellar SDKs/CLI have no ML-DSA key generation yet, so keygen and signing
live in `core` using a vetted ML-DSA library.

## Spec-driven workflow (OpenSpec)

Work is split into 21 ordered changes `c01`..`c21` in `openspec/changes/`; see `openspec/ROADMAP.md`
for order, dependencies, and the anti-regression rules. Apply one at a time with `/opsx:apply <change>`.
Never start a change before its dependencies are archived, and never archive before `make verify` is green.

## Planned layout

| Path | Role |
|---|---|
| `contracts/shard-vault` | `ShardVault`: funds + all inheritance rules. No admin, no upgrade |
| `contracts/vault-factory` | Creates shards. Holds no funds |
| `packages/core` | Key derivation, commitments, digests, encryption, scheduling |
| `packages/pool-adapter` | Wrapper around Stellar Private Payments SDK |
| `apps/web` | Owner / heir / notary UI |
| `apps/cli` | Claim and recovery without the web app |
| `services/relayer`, `services/keeper` | Fee payer and reminders. No authority over funds |

## Hard rules

- **Honesty over polish.** Judges treat unconfirmable claims as not done. Anything unfinished
  or mocked must say so in code, UI, and README. Short demo timers must be labelled.
- **Banned wording:** "first on Stellar", "100% quantum-proof", "anonymous/untraceable", "mixer",
  "our pool", "mainnet ready", "guaranteed secure", "replaces a will".
  Use: "we did not find this combination on Stellar", "funds held in an ML-DSA-controlled vault",
  "breaks the direct link between owner wallet and inheritance", "private entry via Stellar
  Private Payments (Nethermind)", "unaudited".
- **Pool is only the entry door.** SPP uses Groth16 (not post-quantum) and is testnet-only.
  Long-term funds live in the shard, never in the pool. Use the non-GVK pool.
- **Contract invariants (must have tests):**
  1. No claim finishes before `period` has passed and `grace` has ended.
  2. A valid owner action always cancels an open claim.
  3. Only the key matching `heir_commit` can take over.
  4. Each nonce works once.
  5. `refresh` and `delay_claim` never change ownership.
  6. `last_seen` never moves backward or into the future.
- Verify the public-key hash against stored state **before** verifying the signature.
  Digest: `SHA-256(XDR([domain, network_id, vault, nonce, action, args]))`, ML-DSA-65, app-specific context string.
- Never write heir identities or percentages on-chain. Never store the plan-package hash on-chain.
- Pool testnet is XLM and EURC only. Mainnet demo = one `ShardVault` cycle, small value, no pool.

## Spike results (c02, details in `docs/spikes/`)

1. SPP withdraws directly to a shard contract address: **PASS** (tested on testnet).
2. A separate fee payer can submit SPP withdrawals (`spp --sign-as`): **PASS**.
3. Shard cost: creation is cheap (about 0.005 XLM) but rent is not. Instance TTL starts near 7 days; keeping a vault alive costs rent (about 11 XLM per 150 days on testnet). TTL bump is 14d threshold / 45d target. Keeper is required.
4. ML-DSA-65 from `@noble/post-quantum` verifies on-chain: **PASS**.
5. Claim after archival: **BLOCKED** (not observed). Fallback: mandatory keeper, restore step in the CLI.
6. Linkability: shards created together with identical settings are easy to link; mitigations live in c09.

## Hackathon requirements

Public repo, README with a "How to run" section (one command starts the demo), contract IDs or
tx hashes, honest limitations. Scoring: working product 30, innovation 25, market fit 25,
code quality 20. Only work done during the submission period counts.

## Conventions

- Commits: `type(scope): short english sentence`, imperative, lowercase, no period.
  One logical feature per commit. Do not push unless the owner asks.
- Never commit secrets, seeds, or keys.
