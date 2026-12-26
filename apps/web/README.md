# Heirline web (owner page at `/`, heir page at `/heir`)

One plain page per role. It talks to a small program on your own computer (127.0.0.1 only); the page holds no keys and no crypto.
The program wraps the same commands as the CLI, so the CLI and the page behave the same.

```
# demo without funds (everything is MOCK and labelled so)
pnpm --filter @heirline/web start:mock      # then open http://127.0.0.1:8788

# real testnet (needs a relayer and the spp CLI, see the root README)
HEIRLINE_RELAYER=http://127.0.0.1:8787 HEIRLINE_SPP_ACCOUNT=<alias> HEIRLINE_SPP_SIGN_AS=<alias> pnpm --filter @heirline/web start
```

Tests: `pnpm --filter @heirline/web test` (copy lint, local API) and `pnpm --filter @heirline/web test:e2e` (Playwright, needs `playwright install chromium`).
The browser can start only: keys init, plan create, invite, invite collect, fund, check-in, heir change, split change, shards add, inspect, package export.
It cannot spend, claim, or print secrets (except the explicit "Show my 24 recovery words" button).

## Heir page

Open `/heir`. An heir needs no wallet and no XLM: paste the invite link, back up the 24 words (the page checks three of them),
find your shards (from the owner's package file or by scanning the chain with your key), then open the claim when the period is over and finish it after the grace period.
Once a shard is yours you can spend from it or name your own heir. The page lists only your own shards and shows a balance only for shards you control.
Heir actions allowed from the browser: accept, find shards, claim open/finish, spend, set heir, backup check.

## Notary page

Open `/notary`. Read-only: no seed, passphrase or signing input exists on it. Paste the plan view the owner exports with
`package export --notary --out view.json` (shard addresses and commitments, heirs shown as `heir-1`, `heir-2`; no keys, amounts or percentages).
The page compares every commitment with the chain and flags any shard that differs, shows balances, and values the total as the median of at least two fresh price feeds
(stale or failing feeds and outliers are listed as excluded). "Export report" downloads a JSON file with timestamp, network, shard addresses, balances and the result.

Status (honest):
- Verified in tests with the MOCK backend and three fake feeds (MOCK-A/B/C). Not a live oracle.
- `src/oracle.ts` has a SEP-40 reader (`Sep40Feed`), but it is **belum selesai**: not wired into real mode and not checked against a live oracle contract. Without feeds the report says "no price source configured" and shows no value.
- Opening an encrypted package from the notary page is **belum selesai**; only the plain plan view is supported.
