# Heirline

Private, quantum-resistant crypto inheritance on Stellar. Built for **Stellar Hacks: Full Orbit** (DoraHacks). Unaudited, testnet-first.

```
Owner wallet -> Private pool (Stellar Private Payments) -> ML-DSA shard vaults -> Heirs
```

## What it does

When a crypto owner dies, the assets are often lost with the keys. Heirline hands them to the family without publishing who the heirs are or what share each gets.

1. The owner funds several small vaults (**shards**) through a private entry, Stellar Private Payments by Nethermind.
2. Each shard is a small Soroban contract for one heir. Control of a shard belongs to an ML-DSA-65 key, verified on-chain with CAP-87.
3. The owner checks in regularly.
4. If check-ins stop, an heir opens a claim. After a grace period, control of the shard moves to the heir's ML-DSA key. A valid owner action always cancels an open claim.

Funds are held in an ML-DSA-controlled vault. Heir names and shares are never written on-chain. The design breaks the direct link between the owner wallet and the inheritance; it makes no promise of full privacy.
We did not find this combination (private entry, per-heir post-quantum shard vaults, no-account heirs) on Stellar before this hackathon.

## Who it is for

Owners who hold their own keys and want a plan their family can actually use, heirs who have no wallet and no XLM, and notaries or advisers who need to check that a plan matches the chain without touching keys.
Heirline is a complement to an estate plan. It is not a legal will and not legal advice.

## Status (honest)

| Part | State |
|---|---|
| ShardVault and VaultFactory contracts, 6 invariants tested | Done, testnet. Unaudited |
| Key derivation, ML-DSA signing, commitments, plan package | Done |
| Pool entry through Stellar Private Payments | Done on testnet only (the pool is testnet-only and unaudited) |
| Relayer, keeper, CLI (owner, heir, recovery, plan changes) | Done, exercised on testnet |
| Web UI: landing page plus owner, heir and notary pages (React with Mantine, built by `make ui-build`, calm palette, logo) | Done. Fast tests use a **MOCK** chain; `make web-testnet` drives the same pages on real testnet (passed, about 8 minutes) |
| Notary price valuation | Median logic tested. Live Reflector CEX/DEX oracle read on testnet works. Only one XLM oracle was found on testnet, so a median of 2 needs a second source; the page then shows the reading but **no value** |
| Wallet connect with Privy (owner page) | **Experimental.** The "Connect wallet" button is on every page. Needs a public `HEIRLINE_PRIVY_APP_ID` (in the gitignored `apps/web/.env.local`). The sign-in window opens with our app ID; completing a sign-in and creating a Stellar wallet is **not tested** (needs an email code). Signing pool deposits with it is **not done**; they still use the `spp` account |
| Passkey unlock | **Experimental**, virtual authenticator tested only, no real devices |
| `make demo` (nine scenarios on testnet, DEMO timers) | Passes, rows in `docs/evidence.md` |
| `make demo-offline` (same nine on a **MOCK** chain and pool) | Passes. MOCK does not verify signatures |
| Mainnet cycle (one ShardVault, no pool, small value) | **Not done yet** |
| Archive-then-claim (vault expiring while idle) | **Not observed** (spike 5). Mitigation: keeper must refresh rent |
| Encrypted package opening in the notary page, hosted relayer, email notifications | **Not done** |

Short DEMO timers (60 s check-in, 40 s grace) exist only for demos and are labelled everywhere they run.

## Limitations

- Unaudited, and so is the pool.
- The pool path runs on testnet only. Pool deposits are public, and each shard's balance is public.
- Quantum resistance applies to control of the shard. The pool uses Groth16 and network transactions are still Ed25519.
- Silence is not proof of death.
- Regulated assets are not supported by default, because control of the vault moves without a token transfer. An asset issuer can still freeze or claw back where that feature is on.
- Idle shards pay storage rent (about 11 XLM per 150 days on testnet per shard in our measurements), so cost grows with the number of shards and a keeper must refresh them.
- Shards created together with identical settings are easy to link on-chain; the CLI offers spacing and jitter, not a guarantee.

## How to run

```bash
pnpm install      # Node >= 22.12, pnpm
make demo-offline # one command: all nine scenarios on a local MOCK chain, no keys, a few seconds
```

Run the web app:

```bash
./run.sh start        # real Stellar testnet, http://localhost:8788
./run.sh start mock   # fake chain, no keys
./run.sh status
./run.sh stop
```

More:

```bash
make verify       # every capability's tests (unit, contracts, UI with Playwright)
make web-testnet  # the owner, heir and notary pages on real testnet (about 8 minutes, funded aliases)
make demo         # the nine scenarios on Stellar testnet with the real pool (about 10 minutes, needs stellar + spp CLIs and funded aliases, see apps/demo/README.md)
HEIRLINE_WEB_MODE=mock pnpm --filter @heirline/web start   # landing page at /, then /app (owner), /heir, /notary on a MOCK chain (drop the variable for real testnet)
apps/cli/bin/heirline help
```

Toolchain is pinned: Protocol 30, Stellar CLI 30.0.1, `soroban-sdk` 30.0.0, JS SDK 17.4.0.

## Evidence

Contract IDs and transaction hashes (testnet, with the DEMO and MOCK labels) are in [docs/evidence.md](docs/evidence.md), appended by scripts and never edited. Spike results: [docs/spikes](docs/spikes). Testnet factory: `CCO2LY4AOOQ6CRI4HRQEHG2SCMBU2P4E3MTLRQTCRCUZ23252XEELVW2`.
Mainnet: no rows yet.

## Layout

`contracts/` (ShardVault, VaultFactory), `packages/core`, `packages/pool-adapter`, `services/relayer`, `services/keeper`, `apps/cli`, `apps/web`, `apps/demo`, `openspec/` (21 ordered changes with tests).

## Credits

- Stellar Private Payments by Nethermind, the pool behind the private entry (testnet, unaudited). We use it; we did not build it.
- Lattice Will, a fellow hackathon project, for the single-heir ML-DSA vault design that this project extends.
- Official Stellar developer skills (Apache-2.0), kept in `.claude/skills` with their source note.
- `@noble/post-quantum` for ML-DSA.

License: MIT, see [LICENSE](LICENSE).
