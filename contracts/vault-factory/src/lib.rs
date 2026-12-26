#![no_std]
//! VaultFactory: deploys ShardVault instances. No admin, no upgrade, never holds funds,
//! and keeps no owner -> shards mapping (only an event with the new shard address).

use soroban_sdk::{contract, contractevent, contractimpl, contracttype, Address, BytesN, Env};

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    ShardWasm,
}

#[contractevent]
pub struct ShardCreated {
    pub shard: Address,
}

#[contract]
pub struct VaultFactory;

#[contractimpl]
impl VaultFactory {
    /// The shard WASM hash is fixed at construction and can never change.
    pub fn __constructor(env: Env, shard_wasm_hash: BytesN<32>) {
        env.storage().instance().set(&DataKey::ShardWasm, &shard_wasm_hash);
    }

    pub fn shard_wasm_hash(env: Env) -> BytesN<32> {
        env.storage().instance().get(&DataKey::ShardWasm).unwrap()
    }

    /// Anyone may create a shard. Creation grants the caller no power over it.
    /// `salt` is caller-chosen so addresses are not enumerable.
    pub fn create_shard(
        env: Env,
        salt: BytesN<32>,
        owner_hash: BytesN<32>,
        heir_commit: BytesN<32>,
        period: u64,
        grace: u64,
    ) -> Address {
        let wasm: BytesN<32> = env.storage().instance().get(&DataKey::ShardWasm).unwrap();
        let shard = env
            .deployer()
            .with_current_contract(salt)
            .deploy_v2(wasm, (owner_hash, heir_commit, period, grace));
        ShardCreated { shard: shard.clone() }.publish(&env);
        shard
    }
}

#[cfg(test)]
mod test;
