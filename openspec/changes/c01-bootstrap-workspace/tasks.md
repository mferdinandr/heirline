## 1. Workspace

- [x] 1.1 Create Cargo workspace and pnpm workspace skeleton with empty members
- [x] 1.2 Add `rust-toolchain.toml`, `.nvmrc`, `.gitignore` (keys, .env, target)
- [x] 1.3 Add `config/networks.json` and `.env.example`

## 2. Verify gate

- [x] 2.1 Write `Makefile` with `doctor`, `verify`, `verify-<cap>` registration pattern and documented how-to-register
- [x] 2.2 Write `scripts/doctor.sh` checking pinned versions
- [x] 2.3 Add secret-scan script and wire into `verify`

## 3. CI and docs

- [x] 3.1 Add `.github/workflows/ci.yml` running `make doctor` and `make verify`
- [x] 3.2 Add `docs/evidence.md` template (network, contract ID, tx hash, date)
- [x] 3.3 Add placeholder test proving `make verify` fails when a target fails

## 4. Regression gate

- [x] 4.1 Run `make verify-workspace-verify` and fix until green
- [x] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c01-bootstrap-workspace --strict`
