# On-chain evidence

Append-only. Rows are written by scripts or copied from explorer output, never invented.
Network labels: `testnet` or `mainnet`. Mark demo timers (DEMO) and mock components (MOCK).

| Date (UTC) | Network | What | Contract ID / Account | Tx hash | Notes |
|---|---|---|---|---|---|
| 2026-12-26 | testnet | c04 ShardVault deploy (period 3600s, grace 600s; DEMO key = public golden seed, test only) | CD52HFQORUVTUKMEX4TLO3BNSBPP43EGE6X5WCFZBHS4G3QSTBHEI7WD | a9b3e2d42b9e39a78272ecbb573ca73e4f84ae8406c71a40c61e3f2fcff25bb2 | wasm built from contracts/shard-vault |
| 2026-12-26 | testnet | c04 check_in verified on-chain with ML-DSA-65 signature produced by packages/core (nonce 0) | CD52HFQORUVTUKMEX4TLO3BNSBPP43EGE6X5WCFZBHS4G3QSTBHEI7WD | 33969d01ef53de820ca01dadf788e59c9bf1a043a40828c7145debe8db64948d | event checked_in |
| 2026-12-26 | testnet | c04 funding vault with 10 XLM (native SAC) | CD52HFQORUVTUKMEX4TLO3BNSBPP43EGE6X5WCFZBHS4G3QSTBHEI7WD | a5871bbb0c8a84d7334c699850bcf53ccfcf36ed22f81c1eab624c1fcda9612a | plain SAC transfer |
| 2026-12-26 | testnet | c04 spend 4 XLM out of the vault with ML-DSA-65 signature (nonce 1) | CD52HFQORUVTUKMEX4TLO3BNSBPP43EGE6X5WCFZBHS4G3QSTBHEI7WD | 3350d77231d979df8d764a299fb384a8cbd7ea7f9c0312b78647f0071f6a79f4 | vault balance 6 XLM afterwards |
