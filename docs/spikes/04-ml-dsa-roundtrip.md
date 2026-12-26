# Spike 4: ML-DSA-65 key generation in JS verified on-chain

**Verdict: PASS**

- Library: `@noble/post-quantum` 0.8.1 (`ml_dsa65`, pure FIPS 204, external interface), wrapped behind `MlDsa65` in `packages/core`.
- Rust test signer (dev only): `ml-dsa` 0.1.3.
- Interop: a signature produced by the TypeScript library verifies in the contract (`typescript_signature_verifies_in_contract`), and the XDR digest built in TypeScript equals the one built in Rust (fixture `testdata/interop-check-in.json`).
- On testnet: `check_in` signed in TypeScript, verified by `ml_dsa_65_verify`: tx `33969d01ef53de820ca01dadf788e59c9bf1a043a40828c7145debe8db64948d`. Resource use: 3.65 M instructions, 500 write bytes.
- Sizes: public key 1952 B, signature 3309 B (about 5.3 KB per authorized call; the contract stores only hashes).
- Wrong context, wrong key and altered signature are rejected (contract tests).

**Decision:** keep `@noble/post-quantum` in `core`. Context string `heirline/v1`.
