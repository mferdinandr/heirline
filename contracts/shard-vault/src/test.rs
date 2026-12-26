#![cfg(test)]
extern crate std;

use ml_dsa::{ExpandedSigningKey, MlDsa65};
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token::{StellarAssetClient, TokenClient},
    vec, Address, Bytes, BytesN, Env, IntoVal, Symbol, Val, Vec,
};

use crate::{action_digest, ShardVault, ShardVaultArgs, ShardVaultClient, Status, CONTEXT, PUBLIC_KEY_LEN, SIGNATURE_LEN};

pub(crate) type Key = ExpandedSigningKey<MlDsa65>;

pub(crate) fn key(seed: u8) -> Key {
    ExpandedSigningKey::from_seed(&[seed; 32].into())
}
pub(crate) fn pk(e: &Env, k: &Key) -> BytesN<PUBLIC_KEY_LEN> {
    BytesN::from_array(e, &k.verifying_key().encode().into())
}
pub(crate) fn hash(e: &Env, pk: &BytesN<PUBLIC_KEY_LEN>) -> BytesN<32> {
    e.crypto().sha256(&Bytes::from(pk.clone())).to_bytes()
}
pub(crate) fn sign_digest(e: &Env, k: &Key, d: &BytesN<32>) -> BytesN<SIGNATURE_LEN> {
    let s = k.sign_deterministic(d.to_array().as_slice(), CONTEXT).unwrap();
    BytesN::from_array(e, &s.encode().into())
}

pub(crate) struct Ctx<'a> {
    pub(crate) env: Env,
    pub(crate) client: ShardVaultClient<'a>,
    pub(crate) owner: Key,
}

pub(crate) const T0: u64 = 1_000_000;

pub(crate) fn setup<'a>() -> Ctx<'a> {
    let env = Env::default();
    env.ledger().with_mut(|l| l.timestamp = T0);
    let owner = key(1);
    let id = env.register(
        ShardVault,
        ShardVaultArgs::__constructor(&hash(&env, &pk(&env, &owner)), &BytesN::from_array(&env, &[9; 32]), &1_000u64, &100u64),
    );
    let client = ShardVaultClient::new(&env, &id);
    Ctx { env, client, owner }
}

impl<'a> Ctx<'a> {
    pub(crate) fn digest(&self, action: &str, args: Vec<Val>) -> BytesN<32> {
        let nonce = self.client.state().nonce;
        self.env.as_contract(&self.client.address, || action_digest(&self.env, nonce, Symbol::new(&self.env, action), args))
    }
    pub(crate) fn sign(&self, k: &Key, action: &str, args: Vec<Val>) -> BytesN<SIGNATURE_LEN> {
        sign_digest(&self.env, k, &self.digest(action, args))
    }
    pub(crate) fn check_in(&self, at: u64) -> BytesN<SIGNATURE_LEN> {
        self.sign(&self.owner, "check_in", vec![&self.env, at.into_val(&self.env)])
    }
}

#[test]
fn initial_state_is_active() {
    let c = setup();
    let s = c.client.state();
    assert_eq!(s.last_seen, T0);
    assert_eq!(s.nonce, 0);
    assert_eq!(s.period, 1_000);
    assert_eq!(c.client.status(), Status::Active);
}

#[test]
#[should_panic]
fn constructor_rejects_zero_period() {
    let env = Env::default();
    env.register(ShardVault, ShardVaultArgs::__constructor(&BytesN::from_array(&env, &[1; 32]), &BytesN::from_array(&env, &[2; 32]), &0u64, &1u64));
}

#[test]
fn owner_check_in_updates_last_seen_and_nonce() {
    let c = setup();
    c.env.ledger().with_mut(|l| l.timestamp = T0 + 500);
    c.client.check_in(&pk(&c.env, &c.owner), &c.check_in(T0 + 400), &(T0 + 400));
    let s = c.client.state();
    assert_eq!(s.last_seen, T0 + 400);
    assert_eq!(s.nonce, 1);
}

#[test]
fn wrong_key_is_rejected_before_verification() {
    let c = setup();
    c.env.ledger().with_mut(|l| l.timestamp = T0 + 500);
    let other = key(2);
    let sig = c.sign(&other, "check_in", vec![&c.env, (T0 + 400).into_val(&c.env)]);
    let r = c.client.try_check_in(&pk(&c.env, &other), &sig, &(T0 + 400));
    assert_eq!(r.unwrap_err().unwrap(), crate::Error::NotOwner.into());
}

#[test]
fn altered_signature_is_rejected() {
    let c = setup();
    c.env.ledger().with_mut(|l| l.timestamp = T0 + 500);
    let mut raw = c.check_in(T0 + 400).to_array();
    raw[10] ^= 0xff;
    let bad = BytesN::from_array(&c.env, &raw);
    assert!(c.client.try_check_in(&pk(&c.env, &c.owner), &bad, &(T0 + 400)).is_err());
    assert_eq!(c.client.state().nonce, 0);
}

#[test]
fn replay_is_rejected() {
    let c = setup();
    c.env.ledger().with_mut(|l| l.timestamp = T0 + 500);
    let sig = c.check_in(T0 + 400);
    c.client.check_in(&pk(&c.env, &c.owner), &sig, &(T0 + 400));
    c.env.ledger().with_mut(|l| l.timestamp = T0 + 600);
    assert!(c.client.try_check_in(&pk(&c.env, &c.owner), &sig, &(T0 + 400)).is_err());
}

#[test]
fn signature_for_another_vault_is_rejected() {
    let a = setup();
    let env = &a.env;
    let b_id = env.register(
        ShardVault,
        ShardVaultArgs::__constructor(&hash(env, &pk(env, &a.owner)), &BytesN::from_array(env, &[9; 32]), &1_000u64, &100u64),
    );
    let b = ShardVaultClient::new(env, &b_id);
    env.ledger().with_mut(|l| l.timestamp = T0 + 500);
    let sig_for_a = a.check_in(T0 + 400);
    assert!(b.try_check_in(&pk(env, &a.owner), &sig_for_a, &(T0 + 400)).is_err());
}

#[test]
fn future_signed_at_is_rejected() {
    let c = setup();
    c.env.ledger().with_mut(|l| l.timestamp = T0 + 500);
    let r = c.client.try_check_in(&pk(&c.env, &c.owner), &c.check_in(T0 + 501), &(T0 + 501));
    assert_eq!(r.unwrap_err().unwrap(), crate::Error::InvalidTime.into());
}

#[test]
fn backward_signed_at_is_rejected() {
    let c = setup();
    c.env.ledger().with_mut(|l| l.timestamp = T0 + 500);
    let r = c.client.try_check_in(&pk(&c.env, &c.owner), &c.check_in(T0), &T0);
    assert_eq!(r.unwrap_err().unwrap(), crate::Error::InvalidTime.into());
}

#[test]
fn spend_moves_tokens() {
    let c = setup();
    let env = &c.env;
    env.mock_all_auths();
    let admin = Address::generate(env);
    let sac = env.register_stellar_asset_contract_v2(admin);
    StellarAssetClient::new(env, &sac.address()).mint(&c.client.address, &1_000);
    let to = Address::generate(env);
    let args = vec![env, sac.address().into_val(env), to.clone().into_val(env), 400i128.into_val(env)];
    let sig = c.sign(&c.owner, "spend", args);
    c.client.spend(&pk(env, &c.owner), &sig, &sac.address(), &to, &400);
    let t = TokenClient::new(env, &sac.address());
    assert_eq!(t.balance(&to), 400);
    assert_eq!(t.balance(&c.client.address), 600);
}

#[test]
fn spend_rejects_non_positive_amount() {
    let c = setup();
    let env = &c.env;
    let token = Address::generate(env);
    let to = Address::generate(env);
    let sig = c.sign(&c.owner, "spend", vec![env, token.clone().into_val(env), to.clone().into_val(env), 0i128.into_val(env)]);
    let r = c.client.try_spend(&pk(env, &c.owner), &sig, &token, &to, &0);
    assert_eq!(r.unwrap_err().unwrap(), crate::Error::InvalidAmount.into());
}

#[test]
fn set_heir_and_timing() {
    let c = setup();
    let env = &c.env;
    let new_commit = BytesN::from_array(env, &[5; 32]);
    let sig = c.sign(&c.owner, "set_heir", vec![env, new_commit.clone().into_val(env)]);
    c.client.set_heir(&pk(env, &c.owner), &sig, &new_commit);
    assert_eq!(c.client.state().heir_commit, new_commit);
    let sig = c.sign(&c.owner, "set_timing", vec![env, 2_000u64.into_val(env), 200u64.into_val(env)]);
    c.client.set_timing(&pk(env, &c.owner), &sig, &2_000, &200);
    let s = c.client.state();
    assert_eq!((s.period, s.grace, s.nonce), (2_000, 200, 2));
}

#[test]
fn rotate_owner_needs_both_keys() {
    let c = setup();
    let env = &c.env;
    let new_key = key(3);
    let new_hash = hash(env, &pk(env, &new_key));
    let args = vec![env, new_hash.clone().into_val(env)];
    let digest = c.digest("rotate_owner", args);
    let old_sig = sign_digest(env, &c.owner, &digest);
    // only the old key signs: the "new" signature is made by the old key too
    let bad = c.client.try_rotate_owner(&pk(env, &c.owner), &old_sig, &pk(env, &new_key), &old_sig);
    assert!(bad.is_err());
    let new_sig = sign_digest(env, &new_key, &digest);
    c.client.rotate_owner(&pk(env, &c.owner), &old_sig, &pk(env, &new_key), &new_sig);
    assert_eq!(c.client.state().owner_hash, new_hash);
    // old key no longer works
    c.env.ledger().with_mut(|l| l.timestamp = T0 + 500);
    let r = c.client.try_check_in(&pk(env, &c.owner), &c.check_in(T0 + 400), &(T0 + 400));
    assert_eq!(r.unwrap_err().unwrap(), crate::Error::NotOwner.into());
}

/// Invariants 4 and 6: nonce only grows on success; last_seen never moves backward or past ledger time.
#[test]
fn nonce_and_last_seen_are_monotonic_under_random_calls() {
    let c = setup();
    let mut rng: u64 = 0x2545F4914F6CDD1D;
    let mut prev_nonce = 0u64;
    let mut prev_seen = c.client.state().last_seen;
    let mut now = T0;
    for _ in 0..40 {
        rng ^= rng << 13;
        rng ^= rng >> 7;
        rng ^= rng << 17;
        now += rng % 50;
        c.env.ledger().with_mut(|l| l.timestamp = now);
        let at = (now as i64 + (rng % 200) as i64 - 100).max(0) as u64; // sometimes past, sometimes future
        let _ = c.client.try_check_in(&pk(&c.env, &c.owner), &c.check_in(at), &at);
        let s = c.client.state();
        assert!(s.nonce >= prev_nonce && s.nonce <= prev_nonce + 1);
        assert!(s.last_seen >= prev_seen && s.last_seen <= now);
        prev_nonce = s.nonce;
        prev_seen = s.last_seen;
    }
}

/// A signature produced by packages/core (TypeScript, @noble/post-quantum) must verify in the contract.
#[test]
fn typescript_signature_verifies_in_contract() {
    let raw = std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/../../testdata/interop-check-in.json")).unwrap();
    let f: serde_json::Value = serde_json::from_str(&raw).unwrap();
    let hex_of = |k: &str| hex::decode(f[k].as_str().unwrap()).unwrap();

    let env = Env::default();
    let net_id: [u8; 32] = hex_of("networkIdHex").try_into().unwrap();
    env.ledger().with_mut(|l| {
        l.timestamp = 1_000_000;
        l.network_id = net_id;
    });
    let public_key = BytesN::from_array(&env, &hex_of("publicKeyHex").try_into().unwrap());
    let vault = Address::from_str(&env, f["vault"].as_str().unwrap());
    env.register_at(
        &vault,
        ShardVault,
        ShardVaultArgs::__constructor(&hash(&env, &public_key), &BytesN::from_array(&env, &[9; 32]), &1_000u64, &100u64),
    );
    let client = ShardVaultClient::new(&env, &vault);
    let signed_at = f["signedAt"].as_u64().unwrap();
    env.ledger().with_mut(|l| l.timestamp = signed_at + 100);

    let d = env.as_contract(&vault, || action_digest(&env, 0, Symbol::new(&env, "check_in"), vec![&env, signed_at.into_val(&env)]));
    assert_eq!(d.to_array().to_vec(), hex_of("digestHex"), "TS and contract digests differ");

    let sig = BytesN::from_array(&env, &hex_of("signatureHex").try_into().unwrap());
    client.check_in(&public_key, &sig, &signed_at);
    assert_eq!(client.state().last_seen, signed_at);
}

#[test]
fn check_in_submitted_a_day_late_does_not_extend_life() {
    // A relayer may submit late (jitter, outage). The signed time is what counts, never the submission time.
    let c = setup();
    let signed = T0 + 400;
    let sig = c.check_in(signed);
    c.env.ledger().with_mut(|l| l.timestamp = signed + 86_400);
    c.client.check_in(&pk(&c.env, &c.owner), &sig, &signed);
    assert_eq!(c.client.state().last_seen, signed);
}
