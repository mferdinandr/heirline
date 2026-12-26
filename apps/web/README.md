# Heirline web (owner page)

One plain page. It talks to a small program on your own computer (127.0.0.1 only); the page holds no keys and no crypto.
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
