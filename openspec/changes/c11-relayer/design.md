## Context

Source of truth 9.4, 10.1, 11.3. Relayer outage must not block claims: CLI can submit with any fee payer.

## Goals / Non-Goals

**Goals:**
- Zero custody; can be replaced by the user.
- Randomized submission to reduce timing links.

**Non-Goals:**
- Hosting/ops beyond a documented local run.

## Decisions

- **Stateless-ish:** queue persisted only to survive restarts.
- **Policy checks mirror the contract** (time, nonce) to fail fast but the contract remains authoritative.
- **User-configurable relayer URL** in CLI and web.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Relayer sees many shards] -> documented; user can self-host.
