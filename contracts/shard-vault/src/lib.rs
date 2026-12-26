#![no_std]
//! ShardVault: one small vault for one heir, controlled by an ML-DSA-65 key.
//! No admin, no upgrade function. Owner actions are authorized by an ML-DSA-65 signature over
//! `SHA-256(XDR([domain, network_id, vault, nonce, action, args]))` (see packages/core).

use soroban_sdk::xdr::ToXdr;
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, Bytes,
    BytesN, Env, IntoVal, Symbol, Val, Vec,
};

pub const PUBLIC_KEY_LEN: usize = 1952;
pub const SIGNATURE_LEN: usize = 3309;
/// FIPS 204 context string. Frozen: changing it invalidates every signature.
pub const CONTEXT: &[u8] = b"heirline/v1";
/// Digest domain for owner actions. Frozen.
pub const OWNER_ACTION_DOMAIN: &[u8] = b"heirline/v1/owner-action";

const DAY_LEDGERS: u32 = 17_280;
const BUMP_THRESHOLD: u32 = 30 * DAY_LEDGERS;
const BUMP_TO: u32 = 150 * DAY_LEDGERS;

/// Error codes are frozen once released. New codes are only appended.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotOwner = 1,
    InvalidTime = 2,
    InvalidAmount = 3,
    InvalidConfig = 4,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    State,
}

/// Full layout is reserved now so later changes only add functions, never fields.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct State {
    pub owner_hash: BytesN<32>,
    pub heir_commit: BytesN<32>,
    pub guardian_commit: Option<BytesN<32>>,
    pub period: u64,
    pub grace: u64,
    pub last_seen: u64,
    pub claim_opened_at: Option<u64>,
    pub claimant_hash: Option<BytesN<32>>,
    pub delay_used: u64,
    pub nonce: u64,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Status {
    Active,
    Claiming,
}

#[contractevent]
pub struct CheckedIn {
    pub signed_at: u64,
}
#[contractevent]
pub struct Spent {
    pub token: Address,
    pub to: Address,
    pub amount: i128,
}
#[contractevent]
pub struct HeirSet {
    pub heir_commit: BytesN<32>,
}
#[contractevent]
pub struct TimingSet {
    pub period: u64,
    pub grace: u64,
}
#[contractevent]
pub struct OwnerRotated {
    pub new_owner_hash: BytesN<32>,
}

/// `SHA-256(XDR(Vec[Bytes(domain), Bytes(network_id), Address(vault), U64(nonce), Symbol(action), Vec(args)]))`
pub fn action_digest(env: &Env, nonce: u64, action: Symbol, args: Vec<Val>) -> BytesN<32> {
    let mut v: Vec<Val> = Vec::new(env);
    v.push_back(Bytes::from_slice(env, OWNER_ACTION_DOMAIN).into_val(env));
    v.push_back(Bytes::from(env.ledger().network_id()).into_val(env));
    v.push_back(env.current_contract_address().into_val(env));
    v.push_back(nonce.into_val(env));
    v.push_back(action.into_val(env));
    v.push_back(args.into_val(env));
    env.crypto().sha256(&v.to_xdr(env)).to_bytes()
}

fn hash_key(env: &Env, pk: &BytesN<PUBLIC_KEY_LEN>) -> BytesN<32> {
    env.crypto().sha256(&Bytes::from(pk.clone())).to_bytes()
}

fn verify(env: &Env, pk: &BytesN<PUBLIC_KEY_LEN>, digest: &BytesN<32>, sig: &BytesN<SIGNATURE_LEN>) {
    env.crypto().ml_dsa_65_verify(
        pk,
        &Bytes::from(digest.clone()),
        sig,
        &Bytes::from_slice(env, CONTEXT),
    );
}

fn load(env: &Env) -> State {
    env.storage().instance().extend_ttl(BUMP_THRESHOLD, BUMP_TO);
    env.storage().instance().get(&DataKey::State).unwrap()
}

fn save(env: &Env, s: &State) {
    env.storage().instance().set(&DataKey::State, s);
}

/// Owner authorization: hash check BEFORE signature verification, then nonce bump.
/// Any valid owner action also clears an open claim (the owner is alive).
fn authorize_owner(
    env: &Env,
    s: &mut State,
    pk: &BytesN<PUBLIC_KEY_LEN>,
    sig: &BytesN<SIGNATURE_LEN>,
    action: Symbol,
    args: Vec<Val>,
) -> BytesN<32> {
    if hash_key(env, pk) != s.owner_hash {
        soroban_sdk::panic_with_error!(env, Error::NotOwner);
    }
    let digest = action_digest(env, s.nonce, action, args);
    verify(env, pk, &digest, sig);
    s.nonce += 1;
    s.claim_opened_at = None;
    s.claimant_hash = None;
    digest
}

#[contract]
pub struct ShardVault;

#[contractimpl]
impl ShardVault {
    /// Runs once at deploy time; the host rejects any second call.
    pub fn __constructor(env: Env, owner_hash: BytesN<32>, heir_commit: BytesN<32>, period: u64, grace: u64) {
        if period == 0 || grace == 0 {
            soroban_sdk::panic_with_error!(&env, Error::InvalidConfig);
        }
        let s = State {
            owner_hash,
            heir_commit,
            guardian_commit: None,
            period,
            grace,
            last_seen: env.ledger().timestamp(),
            claim_opened_at: None,
            claimant_hash: None,
            delay_used: 0,
            nonce: 0,
        };
        save(&env, &s);
    }

    pub fn state(env: Env) -> State {
        load(&env)
    }

    pub fn status(env: Env) -> Status {
        if load(&env).claim_opened_at.is_some() {
            Status::Claiming
        } else {
            Status::Active
        }
    }

    pub fn check_in(env: Env, pk: BytesN<PUBLIC_KEY_LEN>, sig: BytesN<SIGNATURE_LEN>, signed_at: u64) {
        let mut s = load(&env);
        let mut args: Vec<Val> = Vec::new(&env);
        args.push_back(signed_at.into_val(&env));
        authorize_owner(&env, &mut s, &pk, &sig, Symbol::new(&env, "check_in"), args);
        if signed_at <= s.last_seen || signed_at > env.ledger().timestamp() {
            soroban_sdk::panic_with_error!(&env, Error::InvalidTime);
        }
        s.last_seen = signed_at;
        save(&env, &s);
        CheckedIn { signed_at }.publish(&env);
    }

    pub fn spend(
        env: Env,
        pk: BytesN<PUBLIC_KEY_LEN>,
        sig: BytesN<SIGNATURE_LEN>,
        token: Address,
        to: Address,
        amount: i128,
    ) {
        if amount <= 0 {
            soroban_sdk::panic_with_error!(&env, Error::InvalidAmount);
        }
        let mut s = load(&env);
        let mut args: Vec<Val> = Vec::new(&env);
        args.push_back(token.clone().into_val(&env));
        args.push_back(to.clone().into_val(&env));
        args.push_back(amount.into_val(&env));
        authorize_owner(&env, &mut s, &pk, &sig, Symbol::new(&env, "spend"), args);
        save(&env, &s);
        token::Client::new(&env, &token).transfer(&env.current_contract_address(), &to, &amount);
        Spent { token, to, amount }.publish(&env);
    }

    pub fn set_heir(env: Env, pk: BytesN<PUBLIC_KEY_LEN>, sig: BytesN<SIGNATURE_LEN>, heir_commit: BytesN<32>) {
        let mut s = load(&env);
        let mut args: Vec<Val> = Vec::new(&env);
        args.push_back(heir_commit.clone().into_val(&env));
        authorize_owner(&env, &mut s, &pk, &sig, Symbol::new(&env, "set_heir"), args);
        s.heir_commit = heir_commit.clone();
        save(&env, &s);
        HeirSet { heir_commit }.publish(&env);
    }

    pub fn set_timing(env: Env, pk: BytesN<PUBLIC_KEY_LEN>, sig: BytesN<SIGNATURE_LEN>, period: u64, grace: u64) {
        if period == 0 || grace == 0 {
            soroban_sdk::panic_with_error!(&env, Error::InvalidConfig);
        }
        let mut s = load(&env);
        let mut args: Vec<Val> = Vec::new(&env);
        args.push_back(period.into_val(&env));
        args.push_back(grace.into_val(&env));
        authorize_owner(&env, &mut s, &pk, &sig, Symbol::new(&env, "set_timing"), args);
        s.period = period;
        s.grace = grace;
        save(&env, &s);
        TimingSet { period, grace }.publish(&env);
    }

    /// Requires signatures from BOTH the current and the new key over the same digest.
    pub fn rotate_owner(
        env: Env,
        old_pk: BytesN<PUBLIC_KEY_LEN>,
        old_sig: BytesN<SIGNATURE_LEN>,
        new_pk: BytesN<PUBLIC_KEY_LEN>,
        new_sig: BytesN<SIGNATURE_LEN>,
    ) {
        let mut s = load(&env);
        let new_owner_hash = hash_key(&env, &new_pk);
        let mut args: Vec<Val> = Vec::new(&env);
        args.push_back(new_owner_hash.clone().into_val(&env));
        let digest = authorize_owner(&env, &mut s, &old_pk, &old_sig, Symbol::new(&env, "rotate_owner"), args);
        verify(&env, &new_pk, &digest, &new_sig);
        s.owner_hash = new_owner_hash.clone();
        save(&env, &s);
        OwnerRotated { new_owner_hash }.publish(&env);
    }
}

#[cfg(test)]
mod test;
