## Context

Source of truth 9.4, 10.10, UC6. `refresh` is callable by anyone and only extends storage life.

## Goals / Non-Goals

**Goals:**
- Reminders before interval expiry.
- Refresh before TTL lapse.

**Non-Goals:**
- Hosted billing (revenue idea only).

## Decisions

- **Pluggable notifier** interface; default is console/webhook so judges can run it.
- **Dry-run mode** printing intended actions.
- **Keeper stores only shard addresses and contact handles chosen by the user.**

**Interfaces touched from earlier changes:** none; additive only.

## Risks / Trade-offs

- [Keeper outage] -> documented fallback: owner app shows next due date.
