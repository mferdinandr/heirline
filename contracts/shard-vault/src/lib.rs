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
/// Digest domain for heir actions (claim). Frozen.
pub const HEIR_ACTION_DOMAIN: &[u8] = b"heirline/v1/heir-action";
/// Digest domain for guardian actions (delay). Frozen.
pub const GUARDIAN_ACTION_DOMAIN: &[u8] = b"heirline/v1/guardian-action";
/// Domain for the guardian-set commitment. Frozen.
pub const GUARDIAN_COMMIT_DOMAIN: &[u8] = b"heirline/v1/guardian-commit";
/// Total delay guardians may add to one claim: 7 days. Frozen.
pub const MAX_DELAY: u64 = 7 * 24 * 60 * 60;
const MAX_GUARDIANS: u32 = 16;
/// Domain for the heir commitment: SHA-256(domain || heir public key || salt). Frozen.
pub const HEIR_COMMIT_DOMAIN: &[u8] = b"heirline/v1/heir-commit";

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
    NotYetClaimable = 5,
    NotHeir = 6,
    GraceNotOver = 7,
    NoClaim = 8,
    AlreadyClaiming = 9,
    NotGuardian = 10,
    BelowThreshold = 11,
    DelayCapReached = 12,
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
pub struct ClaimOpened {
    pub opened_at: u64,
}
#[contractevent]
pub struct ClaimFinished {
    pub new_owner_hash: BytesN<32>,
}
#[contractevent]
pub struct GuardiansSet {
    pub guardian_commit: BytesN<32>,
}
#[contractevent]
pub struct ClaimDelayed {
    pub delay: u64,
    pub delay_used: u64,
}
#[contractevent]
pub struct OwnerRotated {
    pub new_owner_hash: BytesN<32>,
}

/// `SHA-256(XDR(Vec[Bytes(domain), Bytes(network_id), Address(vault), U64(nonce), Symbol(action), Vec(args)]))`
pub fn action_digest(env: &Env, nonce: u64, action: Symbol, args: Vec<Val>) -> BytesN<32> {
    digest_with_domain(env, OWNER_ACTION_DOMAIN, nonce, action, args)
}

pub fn guardian_digest(env: &Env, nonce: u64, action: Symbol, args: Vec<Val>) -> BytesN<32> {
    digest_with_domain(env, GUARDIAN_ACTION_DOMAIN, nonce, action, args)
}

pub fn heir_digest(env: &Env, nonce: u64, action: Symbol, args: Vec<Val>) -> BytesN<32> {
    digest_with_domain(env, HEIR_ACTION_DOMAIN, nonce, action, args)
}

fn digest_with_domain(env: &Env, domain: &[u8], nonce: u64, action: Symbol, args: Vec<Val>) -> BytesN<32> {
    let mut v: Vec<Val> = Vec::new(env);
    v.push_back(Bytes::from_slice(env, domain).into_val(env));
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

fn heir_commitment(env: &Env, pk: &BytesN<PUBLIC_KEY_LEN>, salt: &BytesN<32>) -> BytesN<32> {
    let mut b = Bytes::from_slice(env, HEIR_COMMIT_DOMAIN);
    b.append(&Bytes::from(pk.clone()));
    b.append(&Bytes::from(salt.clone()));
    env.crypto().sha256(&b).to_bytes()
}

/// `SHA-256(domain || pk_0 || ... || pk_n || threshold(u32 big-endian) || salt)`, keys in the committed order.
pub fn guardian_commitment(env: &Env, pks: &Vec<BytesN<PUBLIC_KEY_LEN>>, threshold: u32, salt: &BytesN<32>) -> BytesN<32> {
    let mut b = Bytes::from_slice(env, GUARDIAN_COMMIT_DOMAIN);
    for k in pks.iter() {
        b.append(&Bytes::from(k));
    }
    b.append(&Bytes::from_slice(env, &threshold.to_be_bytes()));
    b.append(&Bytes::from(salt.clone()));
    env.crypto().sha256(&b).to_bytes()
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

    /// Heir opens a claim once `period` has elapsed since the last owner check-in.
    /// The key must match `heir_commit`; the commitment is checked BEFORE the signature.
    pub fn open_claim(env: Env, pk: BytesN<PUBLIC_KEY_LEN>, salt: BytesN<32>, sig: BytesN<SIGNATURE_LEN>) {
        let mut s = load(&env);
        if s.claim_opened_at.is_some() {
            soroban_sdk::panic_with_error!(&env, Error::AlreadyClaiming);
        }
        if heir_commitment(&env, &pk, &salt) != s.heir_commit {
            soroban_sdk::panic_with_error!(&env, Error::NotHeir);
        }
        let now = env.ledger().timestamp();
        if now < s.last_seen.saturating_add(s.period) {
            soroban_sdk::panic_with_error!(&env, Error::NotYetClaimable);
        }
        let digest = heir_digest(&env, s.nonce, Symbol::new(&env, "open_claim"), Vec::new(&env));
        verify(&env, &pk, &digest, &sig);
        s.nonce += 1;
        s.claim_opened_at = Some(now);
        s.claimant_hash = Some(hash_key(&env, &pk));
        save(&env, &s);
        ClaimOpened { opened_at: now }.publish(&env);
    }

    /// The heir who opened the claim takes over after the grace period. Funds do not move.
    pub fn finish_claim(env: Env, pk: BytesN<PUBLIC_KEY_LEN>, sig: BytesN<SIGNATURE_LEN>) {
        let mut s = load(&env);
        let (opened, claimant) = match (s.claim_opened_at, s.claimant_hash.clone()) {
            (Some(o), Some(c)) => (o, c),
            _ => soroban_sdk::panic_with_error!(&env, Error::NoClaim),
        };
        if hash_key(&env, &pk) != claimant {
            soroban_sdk::panic_with_error!(&env, Error::NotHeir);
        }
        let now = env.ledger().timestamp();
        if now < opened.saturating_add(s.grace).saturating_add(s.delay_used) {
            soroban_sdk::panic_with_error!(&env, Error::GraceNotOver);
        }
        let digest = heir_digest(&env, s.nonce, Symbol::new(&env, "finish_claim"), Vec::new(&env));
        verify(&env, &pk, &digest, &sig);
        s.nonce += 1;
        s.owner_hash = claimant.clone();
        s.heir_commit = BytesN::from_array(&env, &[0u8; 32]); // no preimage exists, so no further claim until set_heir
        s.claim_opened_at = None;
        s.claimant_hash = None;
        s.delay_used = 0;
        s.last_seen = now;
        save(&env, &s);
        ClaimFinished { new_owner_hash: claimant }.publish(&env);
    }

    pub fn set_guardians(env: Env, pk: BytesN<PUBLIC_KEY_LEN>, sig: BytesN<SIGNATURE_LEN>, guardian_commit: BytesN<32>) {
        let mut s = load(&env);
        let mut args: Vec<Val> = Vec::new(&env);
        args.push_back(guardian_commit.clone().into_val(&env));
        authorize_owner(&env, &mut s, &pk, &sig, Symbol::new(&env, "set_guardians"), args);
        s.guardian_commit = Some(guardian_commit.clone());
        save(&env, &s);
        GuardiansSet { guardian_commit }.publish(&env);
    }

    /// Guardians can only DELAY an open claim (capped by MAX_DELAY in total). They reveal the committed set,
    /// and at least `threshold` distinct guardians sign. This never touches ownership or cancels the claim.
    pub fn delay_claim(
        env: Env,
        guardian_pks: Vec<BytesN<PUBLIC_KEY_LEN>>,
        threshold: u32,
        salt: BytesN<32>,
        signer_idx: Vec<u32>,
        sigs: Vec<BytesN<SIGNATURE_LEN>>,
        delay: u64,
    ) {
        let mut s = load(&env);
        if s.claim_opened_at.is_none() {
            soroban_sdk::panic_with_error!(&env, Error::NoClaim);
        }
        let committed = match s.guardian_commit.clone() {
            Some(c) => c,
            None => soroban_sdk::panic_with_error!(&env, Error::NotGuardian),
        };
        let n = guardian_pks.len();
        if n == 0 || n > MAX_GUARDIANS || guardian_commitment(&env, &guardian_pks, threshold, &salt) != committed {
            soroban_sdk::panic_with_error!(&env, Error::NotGuardian);
        }
        if delay == 0 || s.delay_used.saturating_add(delay) > MAX_DELAY {
            soroban_sdk::panic_with_error!(&env, Error::DelayCapReached);
        }
        if signer_idx.len() != sigs.len() {
            soroban_sdk::panic_with_error!(&env, Error::BelowThreshold);
        }
        let mut args: Vec<Val> = Vec::new(&env);
        args.push_back(delay.into_val(&env));
        let digest = guardian_digest(&env, s.nonce, Symbol::new(&env, "delay_claim"), args);
        let mut seen: u32 = 0;
        let mut count: u32 = 0;
        for (i, idx) in signer_idx.iter().enumerate() {
            if idx >= n || seen & (1 << idx) != 0 {
                continue; // out of range or duplicate: counted once, never verified twice
            }
            verify(&env, &guardian_pks.get(idx).unwrap(), &digest, &sigs.get(i as u32).unwrap());
            seen |= 1 << idx;
            count += 1;
        }
        if threshold == 0 || count < threshold {
            soroban_sdk::panic_with_error!(&env, Error::BelowThreshold);
        }
        s.nonce += 1;
        s.delay_used += delay;
        save(&env, &s);
        ClaimDelayed { delay, delay_used: s.delay_used }.publish(&env);
    }

    /// Anyone may call. Only extends storage life; never writes state.
    pub fn refresh(env: Env) {
        load(&env);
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

#[cfg(test)]
mod test_claim;

#[cfg(test)]
mod test_guardians;
