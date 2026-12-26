#![cfg(test)]
//! c06: guardian commitment and capped claim delay.
extern crate std;

use soroban_sdk::{testutils::Ledger, vec, BytesN, Env, IntoVal, Symbol, Val, Vec};

use crate::test::{hash, key, pk, setup, sign_digest, Ctx, Key, T0};
use crate::{guardian_commitment, guardian_digest, heir_digest, MAX_DELAY, PUBLIC_KEY_LEN, SIGNATURE_LEN};

const PERIOD: u64 = 1_000;
const GRACE: u64 = 100;

fn salt(env: &Env) -> BytesN<32> {
    BytesN::from_array(env, &[6; 32])
}

fn at(c: &Ctx, t: u64) {
    c.env.ledger().with_mut(|l| l.timestamp = t);
}

fn heir_commit(env: &Env, heir: &Key) -> BytesN<32> {
    let mut b = soroban_sdk::Bytes::from_slice(env, crate::HEIR_COMMIT_DOMAIN);
    b.append(&soroban_sdk::Bytes::from(pk(env, heir)));
    b.append(&soroban_sdk::Bytes::from(BytesN::from_array(env, &[4; 32])));
    env.crypto().sha256(&b).to_bytes()
}

struct World<'a> {
    c: Ctx<'a>,
    heir: Key,
    guardians: [Key; 3],
    pks: Vec<BytesN<PUBLIC_KEY_LEN>>,
}

/// Vault with heir set, guardians (2-of-3) set, and a claim opened.
fn claiming<'a>() -> World<'a> {
    let c = setup();
    let env = &c.env;
    let heir = key(7);
    let cm = heir_commit(env, &heir);
    let sig = c.sign(&c.owner, "set_heir", vec![env, cm.clone().into_val(env)]);
    c.client.set_heir(&pk(env, &c.owner), &sig, &cm);
    let guardians = [key(11), key(12), key(13)];
    let mut pks: Vec<BytesN<PUBLIC_KEY_LEN>> = Vec::new(env);
    for g in guardians.iter() {
        pks.push_back(pk(env, g));
    }
    let gc = guardian_commitment(env, &pks, 2, &salt(env));
    let sig = c.sign(&c.owner, "set_guardians", vec![env, gc.clone().into_val(env)]);
    c.client.set_guardians(&pk(env, &c.owner), &sig, &gc);
    at(&c, T0 + PERIOD);
    let nonce = c.client.state().nonce;
    let d = env.as_contract(&c.client.address, || heir_digest(env, nonce, Symbol::new(env, "open_claim"), Vec::<Val>::new(env)));
    c.client.open_claim(&pk(env, &heir), &BytesN::from_array(env, &[4; 32]), &sign_digest(env, &heir, &d));
    World { c, heir, guardians, pks }
}

impl<'a> World<'a> {
    fn delay(&self, who: &[usize], delay: u64) -> Result<(), ()> {
        let env = &self.c.env;
        let nonce = self.c.client.state().nonce;
        let d = env.as_contract(&self.c.client.address, || guardian_digest(env, nonce, Symbol::new(env, "delay_claim"), vec![env, delay.into_val(env)]));
        let mut idx: Vec<u32> = Vec::new(env);
        let mut sigs: Vec<BytesN<SIGNATURE_LEN>> = Vec::new(env);
        for &i in who {
            idx.push_back(i as u32);
            sigs.push_back(sign_digest(env, &self.guardians[i], &d));
        }
        self.c.client.try_delay_claim(&self.pks, &2, &salt(env), &idx, &sigs, &delay).map(|_| ()).map_err(|_| ())
    }
}

#[test]
fn owner_sets_guardians_and_stranger_cannot() {
    let c = setup();
    let env = &c.env;
    let gc = BytesN::from_array(env, &[3; 32]);
    let stranger = key(5);
    let sig = c.sign(&stranger, "set_guardians", vec![env, gc.clone().into_val(env)]);
    assert!(c.client.try_set_guardians(&pk(env, &stranger), &sig, &gc).is_err());
    let sig = c.sign(&c.owner, "set_guardians", vec![env, gc.clone().into_val(env)]);
    c.client.set_guardians(&pk(env, &c.owner), &sig, &gc);
    assert_eq!(c.client.state().guardian_commit, Some(gc));
}

#[test]
fn threshold_met_extends_the_grace_period() {
    let w = claiming();
    assert!(w.delay(&[0, 2], 300).is_ok());
    assert_eq!(w.c.client.state().delay_used, 300);
    // original finish time (open + grace) no longer enough
    at(&w.c, T0 + PERIOD + GRACE);
    let env = &w.c.env;
    let nonce = w.c.client.state().nonce;
    let d = env.as_contract(&w.c.client.address, || heir_digest(env, nonce, Symbol::new(env, "finish_claim"), Vec::<Val>::new(env)));
    let r = w.c.client.try_finish_claim(&pk(env, &w.heir), &sign_digest(env, &w.heir, &d));
    assert_eq!(r.unwrap_err().unwrap(), crate::Error::GraceNotOver.into());
}

#[test]
fn below_threshold_is_rejected() {
    let w = claiming();
    assert!(w.delay(&[1], 300).is_err());
    assert_eq!(w.c.client.state().delay_used, 0);
}

#[test]
fn duplicate_guardian_counts_once() {
    let w = claiming();
    assert!(w.delay(&[1, 1], 300).is_err());
}

#[test]
fn delay_cap_is_enforced() {
    let w = claiming();
    assert!(w.delay(&[0, 1], MAX_DELAY).is_ok());
    assert!(w.delay(&[0, 1], 1).is_err());
    assert_eq!(w.c.client.state().delay_used, MAX_DELAY);
}

#[test]
fn guardians_cannot_change_ownership_or_cancel() {
    let w = claiming();
    let before = w.c.client.state();
    assert!(w.delay(&[0, 1], 500).is_ok());
    let after = w.c.client.state();
    assert_eq!(after.owner_hash, before.owner_hash);
    assert_eq!(after.heir_commit, before.heir_commit);
    assert_eq!(after.claim_opened_at, before.claim_opened_at);
    assert_eq!(after.claimant_hash, before.claimant_hash);
    // a wrong guardian set (different key) is not accepted
    let env = &w.c.env;
    let mut bad = w.pks.clone();
    bad.set(0, pk(env, &key(99)));
    let r = w.c.client.try_delay_claim(&bad, &2, &salt(env), &vec![env, 0u32, 1u32], &Vec::new(env), &10);
    assert!(r.is_err());
    let _ = hash(env, &pk(env, &w.heir));
}

/// Invariant 5 extended: delay_claim and refresh never change ownership; total delay never exceeds the cap.
#[test]
fn invariant_5_holds_for_delay_claim_under_random_sequences() {
    let w = claiming();
    let owner0 = w.c.client.state().owner_hash;
    let mut rng: u64 = 0xDEADBEEFCAFE1234;
    for _ in 0..30 {
        rng ^= rng << 13;
        rng ^= rng >> 7;
        rng ^= rng << 17;
        let who: &[usize] = match rng % 4 {
            0 => &[0, 1],
            1 => &[1, 2],
            2 => &[0],
            _ => &[2, 2],
        };
        let _ = w.delay(who, (rng % 400_000) + 1);
        w.c.client.refresh();
        let s = w.c.client.state();
        assert_eq!(s.owner_hash, owner0);
        assert!(s.delay_used <= MAX_DELAY);
        assert!(s.claim_opened_at.is_some());
    }
}

/// The commitment computed by packages/core (TypeScript) equals the one computed in the contract.
#[test]
fn guardian_commitment_matches_typescript_vector() {
    let raw = std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/../../testdata/guardian-vector.json")).unwrap();
    let f: serde_json::Value = serde_json::from_str(&raw).unwrap();
    let env = Env::default();
    let mut pks: Vec<BytesN<PUBLIC_KEY_LEN>> = Vec::new(&env);
    for k in f["pks"].as_array().unwrap() {
        let raw: [u8; PUBLIC_KEY_LEN] = hex::decode(k.as_str().unwrap()).unwrap().try_into().unwrap();
        pks.push_back(BytesN::from_array(&env, &raw));
    }
    let salt: [u8; 32] = hex::decode(f["saltHex"].as_str().unwrap()).unwrap().try_into().unwrap();
    let c = guardian_commitment(&env, &pks, f["threshold"].as_u64().unwrap() as u32, &BytesN::from_array(&env, &salt));
    assert_eq!(c.to_array().to_vec(), hex::decode(f["commitHex"].as_str().unwrap()).unwrap());
}
