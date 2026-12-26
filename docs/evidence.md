# On-chain evidence

Append-only. Rows are written by scripts or copied from explorer output, never invented.
Network labels: `testnet` or `mainnet`. Mark demo timers (DEMO) and mock components (MOCK).

| Date (UTC) | Network | What | Contract ID / Account | Tx hash | Notes |
|---|---|---|---|---|---|
| 2026-12-26 | testnet | c04 ShardVault deploy (period 3600s, grace 600s; DEMO key = public golden seed, test only) | CD52HFQORUVTUKMEX4TLO3BNSBPP43EGE6X5WCFZBHS4G3QSTBHEI7WD | a9b3e2d42b9e39a78272ecbb573ca73e4f84ae8406c71a40c61e3f2fcff25bb2 | wasm built from contracts/shard-vault |
| 2026-12-26 | testnet | c04 check_in verified on-chain with ML-DSA-65 signature produced by packages/core (nonce 0) | CD52HFQORUVTUKMEX4TLO3BNSBPP43EGE6X5WCFZBHS4G3QSTBHEI7WD | 33969d01ef53de820ca01dadf788e59c9bf1a043a40828c7145debe8db64948d | event checked_in |
| 2026-12-26 | testnet | c04 funding vault with 10 XLM (native SAC) | CD52HFQORUVTUKMEX4TLO3BNSBPP43EGE6X5WCFZBHS4G3QSTBHEI7WD | a5871bbb0c8a84d7334c699850bcf53ccfcf36ed22f81c1eab624c1fcda9612a | plain SAC transfer |
| 2026-12-26 | testnet | c04 spend 4 XLM out of the vault with ML-DSA-65 signature (nonce 1) | CD52HFQORUVTUKMEX4TLO3BNSBPP43EGE6X5WCFZBHS4G3QSTBHEI7WD | 3350d77231d979df8d764a299fb384a8cbd7ea7f9c0312b78647f0071f6a79f4 | vault balance 6 XLM afterwards |
| 2026-12-26 | testnet | c05 claim demo [DEMO timers 60s/40s]: deploy; early open_claim rejected (NotYetClaimable #5, simulation only) | CC55H5WO2IWHDXOBB3KKGQ3MND3OJPGEK6R7YFJ6YTNSQYSLS4YEDQVH | (rejected before submit) | scripts/testnet/claim-demo.sh |
| 2026-12-26 | testnet | c05 open_claim after period | CC55H5WO2IWHDXOBB3KKGQ3MND3OJPGEK6R7YFJ6YTNSQYSLS4YEDQVH | 967a48db051903752874b903bcb0d7bcef10262792c930254500cd456b69aba2 | status Claiming |
| 2026-12-26 | testnet | c05 owner check_in cancels the claim | CC55H5WO2IWHDXOBB3KKGQ3MND3OJPGEK6R7YFJ6YTNSQYSLS4YEDQVH | 690801751f81e910c16313a22b52916301643f7d323c09ee0e631f18df9acedd | status Active again |
| 2026-12-26 | testnet | c05 second open_claim (finish before grace then rejected: GraceNotOver #7) | CC55H5WO2IWHDXOBB3KKGQ3MND3OJPGEK6R7YFJ6YTNSQYSLS4YEDQVH | 92cff54468d5023e4abcd4bf851f94b830ade692f8f0bd58004b1b04c90c86d6 | |
| 2026-12-26 | testnet | c05 finish_claim after grace: owner_hash becomes the heir key hash, funds not moved | CC55H5WO2IWHDXOBB3KKGQ3MND3OJPGEK6R7YFJ6YTNSQYSLS4YEDQVH | cd7de773e119197dc5511b715acf5d0691c9d5bbd7dea8e286c5e1446dee7dd3 | owner_hash e81058d3...97fc |
| 2026-12-26 | testnet | c07 VaultFactory deploy (shard wasm hash 13929fb10c96a1f50fdbe5c9c5e29a0915b7f895534944a0517cf826f5e5d61c) | CCO2LY4AOOQ6CRI4HRQEHG2SCMBU2P4E3MTLRQTCRCUZ23252XEELVW2 | bb035575311294a437693dbe7b01df49fa75146b59c80fc984a2176304ace402 | scripts/testnet/factory-demo.sh |
| 2026-12-26 | testnet | c07 create_shard #1 | CDT42LKX2AVWSBOH3AFQXVIN3WDS6BOHNFUWJPN5GV3A6X2DASUTSCEV | 0ee70bb0e6e5079c61d52936a1ad40a0728604317a1911a5af75dd59afee478b | |
| 2026-12-26 | testnet | c07 create_shard #2 | CAJMJQXCZQQHA2XKS3UPGWWJRGAEMLGAH5HUT6SQ5K2DJ6TWOLEGJRZI | 5cea7b5e44586cdaaa6fbf475f839e5b8ad6230b9faca7979c8dc7eaa1e10923 | |
| 2026-12-26 | testnet | c07 create_shard #3 | CB72QFUQ5E43HSETYTY64454OVCY65WJ5SHESBH7XYS3CJT5JTVQDBQ4 | 24c48033caadf8b7e31a0ddbca9cfd6edecb11f872291d6810720484039b220c | |
| 2026-12-26 | testnet | c06 guardian demo [DEMO timers 60s/40s/60s]: set_guardians (2-of-3) | CCWDZXABEYLENRD7Z75UTBUC3FOLLIYNFSY2QBH5IE45M72HR2UND2X2 | c0d05bc3ba1f392ea0dd53bae4c76ee50a24fa0ee0d1b07d8e3384fea1317ae3 | scripts/testnet/guardian-demo.sh |
| 2026-12-26 | testnet | c06 open_claim | CCWDZXABEYLENRD7Z75UTBUC3FOLLIYNFSY2QBH5IE45M72HR2UND2X2 | a16b2f35769cbc654ed5c2074c558b6fc1bc109085abdfbaede177529d815942 | |
| 2026-12-26 | testnet | c06 delay_claim by 60s (guardians 0 and 1 signed); finish before delay ends then rejected (GraceNotOver #7) | CCWDZXABEYLENRD7Z75UTBUC3FOLLIYNFSY2QBH5IE45M72HR2UND2X2 | 9bf9fb0879f7db93f6b345e73960af58b20f35db28fb0efe24878844b403be71 | |
| 2026-12-26 | testnet | c06 finish_claim after the extended grace; owner_hash equals heir key hash | CCWDZXABEYLENRD7Z75UTBUC3FOLLIYNFSY2QBH5IE45M72HR2UND2X2 | 5f86ef88dad1725598926386725d88638a5be6e76c597deb7c3b661d0b0f4abb | |
| 2026-12-26 | testnet | c02 SPP deposit 10 XLM into XLM pool (non-GVK, blocklist) | CCVQ542UHTVJ7IMRH4A4X5IPPY5FTOHONQLFXBKRAOTSQBIIBW7RR3ZI | 0d1386af2246b88b958ff82b827c85cf95fab6fe330a82b325634f1c5beb3954 | spp 0.5.0 |
| 2026-12-26 | testnet | c02 SPP withdraw 2 XLM directly to a ShardVault contract address | CDT42LKX2AVWSBOH3AFQXVIN3WDS6BOHNFUWJPN5GV3A6X2DASUTSCEV | 3d4b2509e0ace5987fdbbc9f5129fa0ad0949fde7dd8e5f596e5873a0db752b2 | spike 1 PASS |
| 2026-12-26 | testnet | c02 SPP withdraw 1 XLM paid and submitted by a separate fee payer (--sign-as) | CAJMJQXCZQQHA2XKS3UPGWWJRGAEMLGAH5HUT6SQ5K2DJ6TWOLEGJRZI | e4b8e460590f20d2fa0c9c4a5943a1625b2b0e46eebb94cec911e5ed1bfadc30 | spike 2 PASS, tx source is the relayer account |
| 2026-12-26 | testnet | c10 pool-adapter withdraw 1 XLM to shard #1 (relayer-paid) | CDT42LKX2AVWSBOH3AFQXVIN3WDS6BOHNFUWJPN5GV3A6X2DASUTSCEV | 9fda5c9e1a08a1c780ad275516d7b5953278bf0e610e415c4b3ca3d06563a831 | packages/pool-adapter integration test |
| 2026-12-26 | testnet | c10 pool-adapter withdraw 1 XLM to shard #2 (relayer-paid) | CAJMJQXCZQQHA2XKS3UPGWWJRGAEMLGAH5HUT6SQ5K2DJ6TWOLEGJRZI | 73c9a72c3162460040a5444903111ad17aa352568c556426e41c0fd4df6a52a7 | |
| 2026-12-26 | testnet | c10 pool-adapter withdraw 1 XLM to shard #3 (relayer-paid) | CB72QFUQ5E43HSETYTY64454OVCY65WJ5SHESBH7XYS3CJT5JTVQDBQ4 | a8c25ee4d647af7eb0e309f6b8c56e77ed52e30dc1dd7680f17b640b9014f040 | |
| 2026-12-26 | testnet | c11 relayer: /shard create_shard [DEMO timers 60s/40s] | CAIKOCHM7OXSLX3K6S3B7EHQVCK3LK2ZKUACRRPHE7IINX2OQC4AJU3U | bb026d4697e1b4bce16df1d37f278a8443a8771fb458ce3b8798bd5c7c705bcf | services/relayer integration test |
| 2026-12-26 | testnet | c11 relayer: check_in submitted by relayer, last_seen equals signed time | CAIKOCHM7OXSLX3K6S3B7EHQVCK3LK2ZKUACRRPHE7IINX2OQC4AJU3U | cbb7f2f728aa513a945a7e8f71c23b64fdaafd0d024f1f5954a958912ecb4aa0 | |
| 2026-12-26 | testnet | c11 relayer: open_claim by a heir with no account, fee paid by relayer | CAIKOCHM7OXSLX3K6S3B7EHQVCK3LK2ZKUACRRPHE7IINX2OQC4AJU3U | e506a01dde938a832b56d10c605d0d793e6e65b152c0a2112ec79ffd4298eec8 | |
| 2026-12-26 | testnet | c11 relayer-down path: finish_claim submitted directly by another fee payer | CAIKOCHM7OXSLX3K6S3B7EHQVCK3LK2ZKUACRRPHE7IINX2OQC4AJU3U | 765d5676cc8f207d1306b9be828a53d66d3b7fcffc8d4bca084f88321c729dca | |
| 2026-12-26 | testnet | c12 heir onboarding: shard created from heir-returned commitment (empty, heir_commit verified on chain) [DEMO timers] | CDGLGOT7K3X7H4ET6NEVXO2KUIIE7GS3255FHJRGJ6RUPSTND2ULH25Z | 2b4cebccf8c456cc9ea729ac2f514e32680cc5b867c9b67fc46f5f4ec380f8f8 | services/relayer onboarding integration test |
| 2026-12-26 | testnet | c12 heir onboarding: second shard of the same invite (random order, jittered) | CBEG267YVD6KJVOOGUKRGSJ64ICSOKM2EEPRGPHAMCB5QGARTAEH4OZA | ba31b20322ae08cdaddbc96b39102ad7eb94c2cb70f138e1ba7c20c3d7ab91f3 | |
| 2026-12-26 | testnet | c13 keeper test shard create [DEMO timers 60s/40s] | CBUNA5ZQ7UYBGQFE72P3KT6Q22QWA4DYWU2MRJKPILCI2RBIQ6RVT6M6 | e2fe51515df03930e16fca842d5f5b035ab5299566bb964f587c6d4cf690ba02 | services/keeper integration test |
| 2026-12-26 | testnet | c13 keeper refresh only (TTL ~7d to >40d, state unchanged) | CBUNA5ZQ7UYBGQFE72P3KT6Q22QWA4DYWU2MRJKPILCI2RBIQ6RVT6M6 | 866dd93bfb221011a178f011c023ebdbcdad931bc267d649d46655628b421911 | |
| 2026-12-26 | testnet | c13 heir open_claim relayed; keeper alerted owner and guardians | CBUNA5ZQ7UYBGQFE72P3KT6Q22QWA4DYWU2MRJKPILCI2RBIQ6RVT6M6 | 93e1b987124068683da9d2e8b750d4c0bd7d540b09f267cffabbff445377558c | |
| 2026-12-26 | testnet | c14 cli e2e fund: pool withdraw 1 XLM to shard 2 [DEMO timers; pool deposit was skipped, balance already in pool] | CBKJD426VXR3WXOJ7KWOOR245UM5TSIJ7WUXVUADX6GA5C5DMBR5LD5T | b93ed0c4e9fc2fbb910fe55b93a843c731521b60dbe09d3a461bafae562ecdf3 | apps/cli e2e test |
| 2026-12-26 | testnet | c14 cli e2e fund: pool withdraw 1 XLM to shard 1 [DEMO timers; pool deposit was skipped, balance already in pool] | CD2O3K6EOC5M4MLXP4RHTXKGDJXUHXC7DSW4IFAEXBTM54V5XRPIC3V4 | 66cf8dc4b18fefe82e2c29c35152dfe500160db0957e16c8d8831df087ca159e | apps/cli e2e test |
| 2026-12-26 | testnet | c14 cli e2e fund: pool withdraw 1 XLM to shard 0 [DEMO timers; pool deposit was skipped, balance already in pool] | CDSQCZNRFXFYDAEE53MJOA2J7HKOTLFIX4O6H3D3MQYMN24CIUDXSDB4 | 2e506bbedd83b16efa7e0ae358936d6e57e053bacb62971ddba176ebe3478f5f | apps/cli e2e test |
| 2026-12-26 | testnet | c14 cli e2e check-in with jittered signed_at, shard 0 | CDSQCZNRFXFYDAEE53MJOA2J7HKOTLFIX4O6H3D3MQYMN24CIUDXSDB4 | f2b1c9f0dadbaecb5c808d8badbe22e4293a10867703fde09cde6e05c18cee9f | |
| 2026-12-26 | testnet | c14 cli e2e check-in with jittered signed_at, shard 1 | CD2O3K6EOC5M4MLXP4RHTXKGDJXUHXC7DSW4IFAEXBTM54V5XRPIC3V4 | bbf19658ba7d82d6a0c37285ff4b75c56d5db5f8577171a3be354f6b81cd9c27 | |
| 2026-12-26 | testnet | c14 cli e2e check-in with jittered signed_at, shard 2 | CBKJD426VXR3WXOJ7KWOOR245UM5TSIJ7WUXVUADX6GA5C5DMBR5LD5T | d8f6cbd9750c964084bf0b0fbe7b627e367970c60a848ca7ef62fb7aab6020c0 | |
| 2026-12-26 | testnet | c14 cli e2e claim open (heir, direct fee payer, no relayer) | CDSQCZNRFXFYDAEE53MJOA2J7HKOTLFIX4O6H3D3MQYMN24CIUDXSDB4 | c5f572fbec7dee914b2b81b589ff6f8f1b43e403a9b8140238b4aef91b989270 | |
| 2026-12-26 | testnet | c14 cli e2e claim open (heir, direct fee payer, no relayer) | CD2O3K6EOC5M4MLXP4RHTXKGDJXUHXC7DSW4IFAEXBTM54V5XRPIC3V4 | 60288a0da5fc0976cae799a2aa740cf371f76a7368e214e9c245e962cf965317 | |
| 2026-12-26 | testnet | c14 cli e2e claim open (heir, direct fee payer, no relayer) | CBKJD426VXR3WXOJ7KWOOR245UM5TSIJ7WUXVUADX6GA5C5DMBR5LD5T | d638a19929123deddb3f910e37f4d4554f1a4508f85ba87047e3a39799058784 | |
| 2026-12-26 | testnet | c14 cli e2e claim finish (direct fee payer) | CDSQCZNRFXFYDAEE53MJOA2J7HKOTLFIX4O6H3D3MQYMN24CIUDXSDB4 | 681071a06f712c906f92ea007cec32584cb89e8fe1c6321a3dca3990a04c03b4 | |
| 2026-12-26 | testnet | c14 cli e2e claim finish (direct fee payer) | CD2O3K6EOC5M4MLXP4RHTXKGDJXUHXC7DSW4IFAEXBTM54V5XRPIC3V4 | 9d1f4fbae1447deb31d4f1543dfb0ccd14853edfeb089a4cff1675e2ce9edfee | |
| 2026-12-26 | testnet | c14 cli e2e claim finish (direct fee payer) | CBKJD426VXR3WXOJ7KWOOR245UM5TSIJ7WUXVUADX6GA5C5DMBR5LD5T | 05e5f9e7b019b976bfefb43fb7babd4a0b390557054f681a651be92ebfb9eee2 | |
| 2026-12-26 | testnet | c14 cli e2e spend 0.5 XLM by the heir key after takeover | CDSQCZNRFXFYDAEE53MJOA2J7HKOTLFIX4O6H3D3MQYMN24CIUDXSDB4 | c20c2d7f33bf2e79275c1d3c5aacbb377341603113941c2c2b7a7a51a1eaad65 | |
| 2026-12-26 | testnet | c15 e2e set_heir: shard 2 heir changed alice -> carol (balance unchanged) [DEMO timers] | owner key #2 signed | ac288c648a813842f69e9b2406dc6dbdf6cf47f87544caf193f50e778d89ddbb | apps/cli changes e2e |
| 2026-12-26 | testnet | c15 e2e set_heir: shard 0 heir changed alice -> carol (balance unchanged) [DEMO timers] | owner key #0 signed | 221440e59d1cbb8cf366777798e8671a54e4f86dd7883d71bc3cf70f2b5cfc92 | apps/cli changes e2e |
| 2026-12-26 | testnet | c15 e2e set_heir: shard 1 heir changed alice -> carol (balance unchanged) [DEMO timers] | owner key #1 signed | b27d47aa4b2aa4e537cc68dc9c308d15cf06dd65d0f3814eeaeaa17f19d1bebd | apps/cli changes e2e |
| 2026-12-26 | testnet | c15 e2e check-in after owner recovery from 24 words, shard 2 | | f72c8ad1d6175e00801723c8078e66a581de28b43619bde82d2c68a3b82fe78d | |
| 2026-12-26 | testnet | c15 e2e check-in after owner recovery from 24 words, shard 1 | | 7601476faac97b6314bd44260a87b26a64648d0e7d9adcc7fc79920e4ea14614 | |
| 2026-12-26 | testnet | c15 e2e check-in after owner recovery from 24 words, shard 0 | | 69b9c3b30964c0ee3fde9ead4eb779327c64807ae1ea82a2092941b2d97a535f | |
| 2026-12-26 | testnet | c15 e2e check-in after owner recovery from 24 words, shard 3 | | 937ede303ed7bccba46b55525b2b277568ecc6a4718085b461a98f4be4fcd163 | |
| 2026-12-26 | testnet | c15 e2e claim open by recovered heir device | CCMUDDFWVG4VCKRVX6OOLUTUDZIZOB6Y567JQZ67J3PTVATEFKYYQZNM | a07f9acc53dd91118c0d3637ad9a88d97ec1e3fa86db76574b80171d46d32386 | |
| 2026-12-26 | testnet | c15 e2e claim open by recovered heir device | CBUDHLG2VG3S7BHMMKQOS5MXSCA7U22Z2VWKYOIEUFUBXQIZ25VDC2E4 | ee5bb252e2d09b46437bbba3390cf87b6355438543487ed3ab0d5134c53c66b3 | |
| 2026-12-26 | testnet | c15 e2e claim open by recovered heir device | CDFXKY4FUC3HTWDUII2PLZSDS2KZT7ZV5ZK3M2X4ECH5NQTA72FOH5XS | 04d36bf79167dc4e7d1895514355ddbad11e39eac0a45a1abc485f47094bceb1 | |
| 2026-12-26 | testnet | c15 e2e claim open by recovered heir device | CCL3AZHB3ECOBSIBQC7TASHI4WAFP5RE5V3TKSLLEBPTK47UMFXRGH2K | 3afcdcdf5eea21a7e7120a2745ccdf92cd4dba29adf1a25f4ec7322dc912dd7d | |
| 2026-12-26 | testnet | c15 e2e fund via pool, shard 0 | | 57e2fbb776b30794abda63e2ecae0f0f7e8bc71ffcfad9177f578c6b7c30515a | |
| 2026-12-26 | testnet | c15 e2e fund via pool, shard 1 | | c678ba03237f2566ad359abaceb90cdabd7e2b9218e5a5335869ce36472ca583 | |
| 2026-12-26 | testnet | c15 e2e fund via pool, shard 2 | | f8c04fdac78bc33bc67e7f8f29c2074fddabd31aa0c1fb61f15525004fabb746 | |
| 2026-12-26 | testnet | c15 e2e fund via pool, shard 3 | | 29c3f3457ab6a9ae4f415f3dfed33a368aea2d07e7387bdd6af2e0988028fc9c | |
