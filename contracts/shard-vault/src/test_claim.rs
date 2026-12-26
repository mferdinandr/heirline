#![cfg(test)]
//! c05: claim opening, grace, cancellation, takeover, refresh, invariants 1, 2, 3, 5.
extern crate std;

use soroban_sdk::{testutils::Ledger, vec, Bytes, BytesN, Env, IntoVal, Symbol, Val, Vec};

use crate::test::{hash, key, pk, setup, sign_digest, Ctx, Key, T0};
use crate::{heir_digest, Status, HEIR_COMMIT_DOMAIN, PUBLIC_KEY_LEN, SIGNATURE_LEN};

const PERIOD: u64 = 1_000;
const GRACE: u64 = 100;

fn commit(env: &Env, heir_pk: &BytesN<PUBLIC_KEY_LEN>, salt: &BytesN<32>) -> BytesN<32> {
    let mut b = Bytes::from_slice(env, HEIR_COMMIT_DOMAIN);
    b.append(&Bytes::from(heir_pk.clone()));
    b.append(&Bytes::from(salt.clone()));
    env.crypto().sha256(&b).to_bytes()
}

fn salt(env: &Env) -> BytesN<32> {
    BytesN::from_array(env, &[4; 32])
}

/// Vault whose heir_commit matches key(7)/salt, set through the real owner flow.
fn with_heir<'a>() -> (Ctx<'a>, Key) {
    let c = setup();
    let heir = key(7);
    let env = &c.env;
    let cm = commit(env, &pk(env, &heir), &salt(env));
    let sig = c.sign(&c.owner, "set_heir", vec![env, cm.clone().into_val(env)]);
    c.client.set_heir(&pk(env, &c.owner), &sig, &cm);
    (c, heir)
}

fn heir_sig(c: &Ctx, k: &Key, action: &str) -> BytesN<SIGNATURE_LEN> {
    let nonce = c.client.state().nonce;
    let d = c.env.as_contract(&c.client.address, || heir_digest(&c.env, nonce, Symbol::new(&c.env, action), Vec::<Val>::new(&c.env)));
    sign_digest(&c.env, k, &d)
}

fn at(c: &Ctx, t: u64) {
    c.env.ledger().with_mut(|l| l.timestamp = t);
}

fn open(c: &Ctx, heir: &Key) {
    let sig = heir_sig(c, heir, "open_claim");
    c.client.open_claim(&pk(&c.env, heir), &salt(&c.env), &sig);
}

#[test]
fn too_early_claim_is_rejected() {
    let (c, heir) = with_heir();
    at(&c, T0 + PERIOD - 1);
    let sig = heir_sig(&c, &heir, "open_claim");
    let r = c.client.try_open_claim(&pk(&c.env, &heir), &salt(&c.env), &sig);
    assert_eq!(r.unwrap_err().unwrap(), crate::Error::NotYetClaimable.into());
}

#[test]
fn wrong_key_or_salt_is_rejected() {
    let (c, _heir) = with_heir();
    at(&c, T0 + PERIOD);
    let other = key(8);
    let sig = heir_sig(&c, &other, "open_claim");
    let r = c.client.try_open_claim(&pk(&c.env, &other), &salt(&c.env), &sig);
    assert_eq!(r.unwrap_err().unwrap(), crate::Error::NotHeir.into());
}

#[test]
fn valid_claim_opens() {
    let (c, heir) = with_heir();
    at(&c, T0 + PERIOD);
    open(&c, &heir);
    assert_eq!(c.client.status(), Status::Claiming);
    assert_eq!(c.client.state().claim_opened_at, Some(T0 + PERIOD));
}

#[test]
fn owner_action_cancels_claim() {
    let (c, heir) = with_heir();
    at(&c, T0 + PERIOD);
    open(&c, &heir);
    at(&c, T0 + PERIOD + 10);
    let t = T0 + PERIOD + 5;
    c.client.check_in(&pk(&c.env, &c.owner), &c.check_in(t), &t);
    assert_eq!(c.client.status(), Status::Active);
    assert_eq!(c.client.state().claim_opened_at, None);
}

#[test]
fn finish_before_grace_is_rejected() {
    let (c, heir) = with_heir();
    at(&c, T0 + PERIOD);
    open(&c, &heir);
    at(&c, T0 + PERIOD + GRACE - 1);
    let sig = heir_sig(&c, &heir, "finish_claim");
    let r = c.client.try_finish_claim(&pk(&c.env, &heir), &sig);
    assert_eq!(r.unwrap_err().unwrap(), crate::Error::GraceNotOver.into());
}

#[test]
fn takeover_moves_control_not_funds() {
    let (c, heir) = with_heir();
    at(&c, T0 + PERIOD);
    open(&c, &heir);
    at(&c, T0 + PERIOD + GRACE);
    let sig = heir_sig(&c, &heir, "finish_claim");
    c.client.finish_claim(&pk(&c.env, &heir), &sig);
    let s = c.client.state();
    assert_eq!(s.owner_hash, hash(&c.env, &pk(&c.env, &heir)));
    assert_eq!(s.claim_opened_at, None);
    assert_eq!(c.client.status(), Status::Active);
}

#[test]
fn other_signer_cannot_finish() {
    let (c, heir) = with_heir();
    at(&c, T0 + PERIOD);
    open(&c, &heir);
    at(&c, T0 + PERIOD + GRACE);
    let other = key(8);
    let sig = heir_sig(&c, &other, "finish_claim");
    let r = c.client.try_finish_claim(&pk(&c.env, &other), &sig);
    assert_eq!(r.unwrap_err().unwrap(), crate::Error::NotHeir.into());
}

#[test]
fn old_owner_is_locked_out_after_takeover() {
    let (c, heir) = with_heir();
    at(&c, T0 + PERIOD);
    open(&c, &heir);
    at(&c, T0 + PERIOD + GRACE);
    let sig = heir_sig(&c, &heir, "finish_claim");
    c.client.finish_claim(&pk(&c.env, &heir), &sig);
    at(&c, T0 + PERIOD + GRACE + 10);
    let t = T0 + PERIOD + GRACE + 5;
    let r = c.client.try_check_in(&pk(&c.env, &c.owner), &c.check_in(t), &t);
    assert_eq!(r.unwrap_err().unwrap(), crate::Error::NotOwner.into());
}

#[test]
fn finish_without_open_claim_is_rejected() {
    let (c, heir) = with_heir();
    at(&c, T0 + PERIOD + GRACE);
    let sig = heir_sig(&c, &heir, "finish_claim");
    let r = c.client.try_finish_claim(&pk(&c.env, &heir), &sig);
    assert_eq!(r.unwrap_err().unwrap(), crate::Error::NoClaim.into());
}

#[test]
fn refresh_changes_no_state() {
    let (c, heir) = with_heir();
    at(&c, T0 + PERIOD);
    open(&c, &heir);
    let before = c.client.state();
    c.client.refresh();
    assert_eq!(c.client.state(), before);
}

/// Invariants 1, 2, 3, 5 under pseudo-random call sequences.
#[test]
fn claim_invariants_hold_under_random_sequences() {
    for seed in 1..=8u64 {
        let (c, heir) = with_heir();
        let env = &c.env;
        let stranger = key(9);
        let mut rng = seed.wrapping_mul(0x9E3779B97F4A7C15) | 1;
        let mut now = T0;
        let mut seen_at_open: Option<u64> = None;
        for _ in 0..60 {
            rng ^= rng << 13;
            rng ^= rng >> 7;
            rng ^= rng << 17;
            now += rng % 400;
            at(&c, now);
            let before = c.client.state();
            match rng % 6 {
                0 => {
                    let t = now.saturating_sub(rng % 7);
                    if c.client.try_check_in(&pk(env, &c.owner), &c.check_in(t), &t).is_ok() {
                        // invariant 2: a valid owner action always cancels
                        assert_eq!(c.client.state().claim_opened_at, None);
                        seen_at_open = None;
                    }
                }
                1 => {
                    let sig = heir_sig(&c, &heir, "open_claim");
                    if c.client.try_open_claim(&pk(env, &heir), &salt(env), &sig).is_ok() {
                        seen_at_open = Some(before.last_seen);
                        assert!(now >= before.last_seen + before.period, "invariant 1: opened before period");
                    }
                }
                2 => {
                    let sig = heir_sig(&c, &stranger, "open_claim");
                    // invariant 3: only the committed key opens
                    assert!(c.client.try_open_claim(&pk(env, &stranger), &salt(env), &sig).is_err());
                }
                3 => {
                    let sig = heir_sig(&c, &heir, "finish_claim");
                    if c.client.try_finish_claim(&pk(env, &heir), &sig).is_ok() {
                        let seen = seen_at_open.expect("finish without open");
                        let opened = before.claim_opened_at.unwrap();
                        assert!(now >= seen + before.period, "invariant 1: finished before period");
                        assert!(now >= opened + before.grace, "invariant 1: finished before grace");
                        assert_eq!(c.client.state().owner_hash, hash(env, &pk(env, &heir)));
                        break; // takeover done; the sequence ends
                    }
                }
                4 => {
                    c.client.refresh();
                    // invariant 5: refresh never changes ownership or claim state
                    assert_eq!(c.client.state(), before);
                }
                _ => {
                    let sig = heir_sig(&c, &stranger, "finish_claim");
                    assert!(c.client.try_finish_claim(&pk(env, &stranger), &sig).is_err());
                }
            }
        }
    }
}
