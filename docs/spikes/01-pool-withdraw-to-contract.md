# Spike 1: can SPP withdraw directly to a shard contract address?

**Verdict: PASS**

- Pool: XLM pool `CCVQ542UHTVJ7IMRH4A4X5IPPY5FTOHONQLFXBKRAOTSQBIIBW7RR3ZI` (testnet, policy `blocklist`, non-GVK).
- Tool: `spp` CLI 0.5.0 (`spp --account heirline-dev withdraw <pool> 2 --to <C-address>`).
- Deposit of 10 XLM: tx `0d1386af2246b88b958ff82b827c85cf95fab6fe330a82b325634f1c5beb3954`.
- Withdraw of 2 XLM straight to ShardVault `CDT42LKX2AVWSBOH3AFQXVIN3WDS6BOHNFUWJPN5GV3A6X2DASUTSCEV` (a `C...` contract address): tx `3d4b2509e0ace5987fdbbc9f5129fa0ad0949fde7dd8e5f596e5873a0db752b2`.
- The shard's native-token balance became `20000000` stroops (2 XLM), confirmed via the SAC `balance` call.

**Decision:** the pool adapter (c10) withdraws directly to the shard. No transit address is needed.

**Caveats:** pool fee is 0.1 XLM per operation; smallest deposit 1 XLM. The pool is a testnet developer preview, unaudited.
