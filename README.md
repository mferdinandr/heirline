<p align="center"><img src="assets/logo.png" alt="Heirline logo" width="120"></p>

# Heirline

### Your crypto shouldn't die with your keys.

**Private, quantum-resistant inheritance on Stellar.** Check in now and then. If you ever stop, the people you chose take over, with no wallet, no XLM, and nobody learning who they are.

Built for **Stellar Hacks: Full Orbit** (DoraHacks). Runs on Stellar testnet. Unaudited.

```
Owner wallet -> Private pool (Stellar Private Payments) -> ML-DSA shard vaults -> Heirs
```

## Why Heirline

- **Heirs need nothing.** No wallet, no XLM. A relayer pays the fees and a 24-word paper backup is all they keep.
- **Nobody sees who inherits what.** Heir names and shares are never written on-chain. Money enters through a private pool, so the owner wallet is not directly linked to the inheritance.
- **Post-quantum control.** Each vault answers to an ML-DSA-65 key, checked on-chain with Stellar's CAP-87.
- **You stay in charge.** Any check-in cancels an open claim until the grace period ends. No admin key, no upgrade path, no custodian: the contracts hold the rules.
- **Verifiable.** A read-only notary page checks a plan against the chain, with a live Reflector price oracle. Every claim in this README ties to real testnet transactions in [docs/evidence.md](docs/evidence.md).

## What it does

1. The owner funds several small vaults (**shards**) through Stellar Private Payments by Nethermind.
2. Each shard is a Soroban contract for one heir, controlled by an ML-DSA-65 key.
3. The owner checks in regularly.
4. If check-ins stop, an heir opens a claim. After the grace period, control of the shard moves to the heir's key.

The design breaks the direct link between the owner wallet and the inheritance; it makes no promise of full privacy. We did not find this combination (private entry, per-heir post-quantum shard vaults, no-account heirs) on Stellar before this hackathon.

## Who it is for

Owners who hold their own keys and want a plan their family can actually use, heirs who have no wallet and no XLM, and notaries or advisers who need to check that a plan matches the chain without touching keys.
Heirline is a complement to an estate plan. It is not a legal will and not legal advice.

## How to run

Clone, set up once, run. About 10 minutes the first time, mostly the pool deposit.

### 1. Install the tools

| Tool | Version | Install |
|---|---|---|
| Node | 22.12 or newer | https://nodejs.org |
| pnpm | any recent | https://pnpm.io/installation |
| Stellar CLI | 30.0.1 | https://developers.stellar.org/docs/tools/cli/install-cli |
| SPP CLI (`spp`) | 0.5 or newer | `curl -fsSL https://nethermindeth.github.io/stellar-private-payments/install.sh \| sh` |

### 2. Clone and install

```bash
git clone https://github.com/mferdinandr/heirline.git
cd heirline
pnpm install
cp .env.example .env  # optional: every value has a default
```

### 3. One-time setup on testnet

```bash
./run.sh setup        # creates and funds two testnet accounts (heirline-dev, heirline-relayer) with friendbot
spp onboard           # read and accept the SPP disclaimer yourself, once
./run.sh fund-pool    # puts 10 XLM into the private pool for the owner (a few minutes: it builds a ZK proof)
```

### 4. Run

```bash
./run.sh start        # builds the app, then open http://localhost:8788
./run.sh status
./run.sh stop
```

Open the app through `localhost`, not `127.0.0.1`.

### 5. Try it (about 5 minutes)

1. Open http://localhost:8788/app. Choose a passphrase and click **Create a new owner key**.
2. Set the total and heirs (for example `100` and `alice:60,bob:40`), click **Preview**, tick the confirmation, click **Save plan**.
3. Click **Create invite link for alice** and copy the link.
4. In a second tab open http://localhost:8788/heir, choose a passphrase, paste the link, click **Accept invite**, write down the 24 words and confirm them.
5. Back on the owner page click **Collect responses and create shards**, then **Fund shards**. This is the slow step (zero-knowledge proofs).
6. Click **I am still here**. Open http://localhost:8788/notary and paste the plan view to check it against the chain.

The page always tells you the next step at the top. Real timers are 30 days of silence before an heir can claim. To watch a whole claim finish in minutes, start with short test timers (60 s check-in, 40 s grace, labelled DEMO):

```bash
HEIRLINE_SHORT_TIMERS=1 ./run.sh start
```

### Settings (`.env`, all optional)

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8788` | Web app port |
| `HEIRLINE_SPP_ACCOUNT` | `heirline-dev` | `stellar keys` alias that owns the pool balance |
| `HEIRLINE_SPP_SIGN_AS` | `heirline-relayer` | Alias that pays fees, also used by the built-in relayer |
| `HEIRLINE_RELAYER_SECRET` | empty | A funded testnet secret instead of the alias. Never commit it |
| `HEIRLINE_SHORT_TIMERS` | `0` | `1` makes new plans use the short DEMO timers |

### Tests

```bash
make verify       # every capability's tests, no funds needed
make web-testnet  # the owner, heir and notary pages on real testnet (about 8 minutes)
make demo         # nine scenarios on testnet with the real pool (about 10 minutes, see apps/demo/README.md)
apps/cli/bin/heirline help
```

### Troubleshooting

| Problem | Fix |
|---|---|
| `libsimdjson` error from node | `brew reinstall simdjson node` |
| "missing or wrong token" | The app was restarted. Reload the page |
| Fund step fails on balance | Run `./run.sh fund-pool` again, or a larger amount |
| Anything else | Read `.run/web.log` |

Toolchain is pinned: Protocol 30, Stellar CLI 30.0.1, `soroban-sdk` 30.0.0, JS SDK 17.4.0.

## Status (honest)

| Part | State |
|---|---|
| ShardVault and VaultFactory contracts, 6 invariants tested | Done, testnet. Unaudited |
| Key derivation, ML-DSA signing, commitments, plan package | Done |
| Pool entry through Stellar Private Payments | Done on testnet only (the pool is testnet-only and unaudited) |
| Relayer, keeper, CLI (owner, heir, recovery, plan changes) | Done, exercised on testnet |
| Web UI: landing page plus owner, heir and notary pages (React with Mantine, built by `make ui-build`, calm palette, logo) | Done. `make web-testnet` drives the pages on real Stellar testnet (passed, about 8 minutes) |
| Notary price valuation | Median logic tested. Live Reflector CEX/DEX oracle read on testnet works. Only one XLM oracle was found on testnet, so a median of 2 needs a second source; the page then shows the reading but **no value** |
| Wallet connect (Stellar Wallets Kit: Freighter, xBull, LOBSTR, MetaMask, Albedo, WalletConnect) | **Experimental.** One \"Connect wallet\" button in every header; it reads the public address only. Connecting a real wallet was not tested here (needs a browser extension). Signing pool deposits with it is **not done**; they still use the `spp` account |
| Passkey unlock | **Experimental**, virtual authenticator tested only, no real devices |
| `make demo` (nine scenarios on testnet, DEMO timers) | Passes, rows in `docs/evidence.md` |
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


## Evidence

Contract IDs and transaction hashes (testnet, with the DEMO labels) are in [docs/evidence.md](docs/evidence.md), appended by scripts and never edited. Spike results: [docs/spikes](docs/spikes). Testnet factory: `CCO2LY4AOOQ6CRI4HRQEHG2SCMBU2P4E3MTLRQTCRCUZ23252XEELVW2`.
Mainnet: no rows yet.

## Layout

`contracts/` (ShardVault, VaultFactory), `packages/core`, `packages/pool-adapter`, `services/relayer`, `services/keeper`, `apps/cli`, `apps/web`, `apps/demo`, `openspec/` (21 ordered changes with tests).

## Credits

- Stellar Private Payments by Nethermind, the pool behind the private entry (testnet, unaudited). We use it; we did not build it.
- Lattice Will, a fellow hackathon project, for the single-heir ML-DSA vault design that this project extends.
- Official Stellar developer skills (Apache-2.0), kept in `.claude/skills` with their source note.
- `@noble/post-quantum` for ML-DSA.

License: MIT, see [LICENSE](LICENSE).
