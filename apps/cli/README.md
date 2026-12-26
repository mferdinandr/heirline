# Heirline CLI

Runs the whole owner and heir lifecycle from a terminal. It is also the claim path that works when the relayer or the web app is down.

```
apps/cli/bin/heirline help
```

Labels: every run prints `testnet`, `DEMO timers` and `MOCK pool` when they apply. `--json` gives machine output (never secrets).
Keys are encrypted at rest (scrypt + AES-256-GCM) with `HEIRLINE_PASSPHRASE`. Recovery words are printed only by `keys backup`.
Direct submission (no relayer): set `HEIRLINE_FEE_PAYER_SECRET` to any funded testnet account. Reads use the relayer's fee payer or `HEIRLINE_READ_ACCOUNT`.

Not done yet: changing a plan after funding (c15), email notifications, hosted relayer.
