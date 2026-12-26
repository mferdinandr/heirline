## Context

Repo only has README and AGENTS.md. Hackathon pins Protocol 30, CLI 30.0.1, soroban-sdk 30.0.0, JS SDK 17.4.0, Node >= 22.12.

## Goals / Non-Goals

**Goals:**
- One command verifies everything built so far.
- Pinned, reproducible toolchain.

**Non-Goals:**
- No product code.

## Decisions

- **Makefile over a task runner:** present on every machine, judges can run it. Alternative: just/nx (extra install).
- **Each capability registers its own `verify-<cap>` target;** `verify` depends on all registered targets, so adding a change cannot remove earlier checks.
- **Network config in one file** (`config/networks.json`) so no package hardcodes RPC URLs or passphrases.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Stellar CLI missing locally] -> bootstrap script checks versions and prints install commands, does not install silently.
