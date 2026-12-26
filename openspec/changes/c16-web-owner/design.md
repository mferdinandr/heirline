## Context

Source of truth 9.2 to 9.4, 11.4, 13. UI wording must follow banned-claims rules.

## Goals / Non-Goals

**Goals:**
- Owner can complete the lifecycle without a terminal.
- Honest limits visible.

**Non-Goals:**
- Heir and notary screens (c17, c18).

## Decisions

- **Reuse the CLI client library;** UI holds no crypto logic.
- **Wallet:** Stellar Wallets Kit for the funding deposit; vault signing is by the local ML-DSA key.
- **Copy lint test** scans UI strings for banned wording.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Browser key storage] -> encrypted local storage with passphrase; recovery from 24 words.
