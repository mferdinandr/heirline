# Spike 3: cost of creating and operating a shard

**Verdict: PASS (with a rent caveat)**

Measured on testnet (Protocol 30), fees charged:

| Action | Fee (XLM) | Tx |
|---|---|---|
| Deploy one ShardVault directly | 0.0054 | `a9b3e2d4...ff25bb2` |
| `create_shard` through the factory | 0.0054 | `0ee70bb0e6e5079c61d52936a1ad40a0728604317a1911a5af75dd59afee478b` |
| Deploy the factory | 0.228 | `bb035575...ace402` |
| Normal owner/heir action (check_in, open_claim, finish_claim, delay_claim, spend) | 0.0016 to 0.0107 | see `docs/evidence.md` |
| FIRST action on a fresh vault (includes extending instance TTL to 150 days) | **11.35 to 15.46** | `33969d01...db64948d`, `967a48db...b69aba2` |

Finding: a new instance lives about 7 days (118,710 ledgers measured on a factory-made shard). My first version extended TTL to 150 days on the first call, and rent for that extension was 11-15 XLM per vault at testnet prices. Rent is proportional to the extension length.

Change made: `BUMP_THRESHOLD` 14 days, `BUMP_TO` 45 days (contracts/shard-vault). Expected rent about 3.4 XLM per 45 days per vault on testnet. Mainnet rent differs and must be re-measured in c21.

**Consequences:**
- Many shards cost rent per shard. The plan estimate (c14) must show rent, not only creation fees.
- The keeper (c13) is required to call `refresh` so idle vaults do not archive.
- Default shard count stays small (README will say so).
