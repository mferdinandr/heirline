## Context

Source of truth 9.5, 10.4, 10.5, 12. Funds stay in the vault; takeover replaces `owner_hash` with the heir key hash.

## Goals / Non-Goals

**Goals:**
- Claim only after period elapsed; takeover only after grace.
- Any valid owner action cancels an open claim.

**Non-Goals:**
- Guardians (c06). Token transfers on claim (none by design).

## Decisions

- **`open_claim(pk, salt, sig)`:** checks `SHA-256(domain||pk||salt) == heir_commit` before verifying the signature; requires `now >= last_seen + period`.
- **`finish_claim`:** requires status Claiming and `now >= claim_opened_at + grace + delay_used`; sets `owner_hash = SHA-256(heir_pk)`, clears heir_commit and claim, bumps nonce.
- **Cancellation:** implemented inside the shared owner-auth path from c04 via a new internal hook that clears `claim_opened_at`; c04 behavior is otherwise unchanged and c04 tests re-run.
- **`refresh`:** extends TTL only; never writes ownership fields.

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Touching owner-auth path] -> hook is additive and covered by re-running every c04 test.
