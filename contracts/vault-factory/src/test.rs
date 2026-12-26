#![cfg(test)]
extern crate std;

use ml_dsa::{ExpandedSigningKey, MlDsa65};
use shard_vault::{action_digest, ShardVaultClient, CONTEXT, PUBLIC_KEY_LEN, SIGNATURE_LEN};
use soroban_sdk::testutils::storage::{Instance as _, Persistent as _, Temporary as _};
use soroban_sdk::{testutils::Ledger, vec, Bytes, BytesN, Env, IntoVal, Symbol, Val, Vec};

use crate::{VaultFactory, VaultFactoryArgs, VaultFactoryClient};

const SHARD_WASM: &[u8] = include_bytes!("../../../target/wasm32v1-none/release/shard_vault.wasm");

fn setup(env: &Env) -> VaultFactoryClient<'_> {
    let hash = env.deployer().upload_contract_wasm(SHARD_WASM);
    let id = env.register(VaultFactory, VaultFactoryArgs::__constructor(&hash));
    VaultFactoryClient::new(env, &id)
}

fn owner_key() -> ExpandedSigningKey<MlDsa65> {
    ExpandedSigningKey::from_seed(&[1u8; 32].into())
}

#[test]
fn creates_and_initializes_a_shard() {
    let env = Env::default();
    env.ledger().with_mut(|l| l.timestamp = 1_000);
    let f = setup(&env);
    let pk = BytesN::<PUBLIC_KEY_LEN>::from_array(&env, &owner_key().verifying_key().encode().into());
    let owner_hash = env.crypto().sha256(&Bytes::from(pk.clone())).to_bytes();
    let heir = BytesN::from_array(&env, &[9; 32]);
    let addr = f.create_shard(&BytesN::from_array(&env, &[1; 32]), &owner_hash, &heir, &600, &60);
    let shard = ShardVaultClient::new(&env, &addr);
    let s = shard.state();
    assert_eq!((s.owner_hash, s.heir_commit, s.period, s.grace), (owner_hash, heir, 600, 60));
}

#[test]
fn factory_made_shard_runs_the_owner_flow() {
    let env = Env::default();
    env.ledger().with_mut(|l| l.timestamp = 1_000);
    let f = setup(&env);
    let k = owner_key();
    let pk = BytesN::<PUBLIC_KEY_LEN>::from_array(&env, &k.verifying_key().encode().into());
    let owner_hash = env.crypto().sha256(&Bytes::from(pk.clone())).to_bytes();
    let addr = f.create_shard(&BytesN::from_array(&env, &[2; 32]), &owner_hash, &BytesN::from_array(&env, &[9; 32]), &600, &60);
    let shard = ShardVaultClient::new(&env, &addr);
    env.ledger().with_mut(|l| l.timestamp = 1_200);
    let args: Vec<Val> = vec![&env, 1_100u64.into_val(&env)];
    let d = env.as_contract(&addr, || action_digest(&env, 0, Symbol::new(&env, "check_in"), args));
    let sig = BytesN::<SIGNATURE_LEN>::from_array(&env, &k.sign_deterministic(d.to_array().as_slice(), CONTEXT).unwrap().encode().into());
    shard.check_in(&pk, &sig, &1_100);
    assert_eq!(shard.state().last_seen, 1_100);
    // a shard cannot be initialized a second time: the constructor ran at deploy, no init function exists
    assert!(shard.state().nonce == 1);
}

#[test]
fn same_salt_cannot_deploy_twice_and_different_salts_differ() {
    let env = Env::default();
    let f = setup(&env);
    let (oh, hc) = (BytesN::from_array(&env, &[1; 32]), BytesN::from_array(&env, &[2; 32]));
    let a = f.create_shard(&BytesN::from_array(&env, &[1; 32]), &oh, &hc, &600, &60);
    let b = f.create_shard(&BytesN::from_array(&env, &[2; 32]), &oh, &hc, &600, &60);
    assert_ne!(a, b);
    assert!(f.try_create_shard(&BytesN::from_array(&env, &[1; 32]), &oh, &hc, &600, &60).is_err());
}

#[test]
fn factory_holds_no_state_beyond_the_wasm_hash() {
    let env = Env::default();
    let f = setup(&env);
    let (oh, hc) = (BytesN::from_array(&env, &[1; 32]), BytesN::from_array(&env, &[2; 32]));
    f.create_shard(&BytesN::from_array(&env, &[1; 32]), &oh, &hc, &600, &60);
    env.as_contract(&f.address, || {
        // only the ShardWasm key exists; no owner registry
        assert!(env.storage().instance().has(&crate::DataKey::ShardWasm));
        assert_eq!(env.storage().instance().all().len(), 1);
        assert_eq!(env.storage().persistent().all().len() + env.storage().temporary().all().len(), 0);
    });
}

#[test]
fn rejects_invalid_shard_config() {
    let env = Env::default();
    let f = setup(&env);
    let (oh, hc) = (BytesN::from_array(&env, &[1; 32]), BytesN::from_array(&env, &[2; 32]));
    assert!(f.try_create_shard(&BytesN::from_array(&env, &[3; 32]), &oh, &hc, &0, &60).is_err());
}
