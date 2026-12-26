## Why

Every later change needs one place to build, test, and gate. Without a cumulative verify command, new features can silently break earlier flows.

## What Changes

- Cargo workspace (contracts) and pnpm workspace (packages, apps, services) with pinned toolchain.
- `make verify` (all capabilities) and `make verify-<capability>` targets, plus a CI workflow that runs `make verify`.
- Testnet/mainnet network config, `.env.example`, and `docs/evidence.md` template.

**Depends on:** none
**Must not break:** none (first change)

## Capabilities

### New Capabilities
- `workspace-verify`: Monorepo layout, pinned toolchain, cumulative verify gate, CI, network config

### Modified Capabilities
None. This change is additive.

## Impact

New directories `contracts/`, `packages/`, `apps/`, `services/`, `scripts/`, `docs/`; `Makefile`; `.github/workflows/ci.yml`; `rust-toolchain.toml`; `.nvmrc`.
