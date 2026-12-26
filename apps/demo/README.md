# Heirline demo suite

Nine scenarios, same code, two worlds.

| # | Scenario |
|---|---|
| 1 | Fund shards through the pool |
| 2 | The trail stops at the pool (nothing a shard stores or the CLI prints names the owner wallet) |
| 3 | On-chain state shows no heirs or shares |
| 4 | A claim is opened, then cancelled by the owner's check-in |
| 5 | Finishing inside the grace period is rejected (#7) |
| 6 | An heir with no wallet and no XLM claims (fee paid by someone else) |
| 7 | One heir failing (bob, NoClaim #8) does not block or undo the others |
| 8 | The heir spends with an ML-DSA signature; the former owner cannot (#1) |
| 9 | A notary verifies the plan view against the chain |

## Run

```bash
make demo-offline   # no network, no keys. MOCK chain, MOCK pool, fake clock. A few seconds.
make demo           # Stellar testnet, DEMO timers, real waiting (about 5 minutes), real pool
```

Output labels DEMO timers, MOCK parts and the testnet-only, unaudited pool. A failing scenario prints which one and the exit code is non-zero.

`make demo` needs `stellar` and `spp` on PATH and two `stellar keys` aliases (override with env vars):
- `HEIRLINE_SPP_ACCOUNT` (default `heirline-dev`): pool owner with a pool balance of at least 4 XLM.
- `HEIRLINE_SPP_SIGN_AS` (default `heirline-relayer`): funded fee payer, also used for the in-process relayer. Or set `HEIRLINE_RELAYER_SECRET`.
- The heirs' fee payer is a fresh account funded by friendbot on every run.

It appends one row per transaction to `docs/evidence.md` (append only, earlier rows are never touched). The offline run writes no evidence: mock hashes are not evidence.

## Honest limits
- Offline does not verify ML-DSA signatures and does not run the contract; it follows its rules. Real verification is in `make demo` and the contract tests.
- Scenario 2 checks what Heirline stores and prints. Following funds on an explorer is manual.
- Scenarios depend on earlier ones; if one fails, later ones may fail too and are reported as such.
