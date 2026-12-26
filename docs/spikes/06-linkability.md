# Spike 6: how easily can an observer link shards?

**Verdict: PASS with caveats (analysis plus partial measurement, no adversarial study)**

What an observer sees on-chain for three shards made in this session through one factory:

| Signal | Observed | Mitigation (owner change) |
|---|---|---|
| Creation source account | identical (the fee payer) | c11 uses a different fee payer per shard when configured; creation times jittered (c09) |
| Creation time | seconds apart | c09 jitter schedule |
| `period` and `grace` | identical | c09 randomizes within a small band |
| `owner_hash` | identical in these demos because the demo reuses key index 0 | the real flow uses one owner key per shard (c03 derivation) |
| Funding path | pool withdrawals to each shard, amount uniform, close in time | c09 uniform denominations and jittered withdrawals; deposit not equal to the total (c09) |
| Pool deposit | visible from the owner wallet | unavoidable; stated in README |
| Pool size | testnet pool has very few users | privacy score warns (c09) |

Conclusion: without c09 mitigations, three shards created back to back by one account with identical settings are trivially linkable. The mechanism is sound, the testnet anonymity set is tiny, and the README must say so. No claim of untraceability is made.
