// EXPERIMENTAL passkey unlock. Optional: the passphrase and the 24 words keep working with or without it.
// A passkey with the WebAuthn PRF extension gives a secret that only this device and passkey can produce. We use it
// as an AES-GCM key to wrap the passphrase, and keep only the wrapped copy in this browser's localStorage.
// Nothing here touches key derivation or the key file. Needs http://localhost:<port> (a passkey cannot be tied to 127.0.0.1).
(() => {
  const PRF_SALT = new TextEncoder().encode("heirline/passkey-prf/v1");
  const b64 = (u8) => btoa(String.fromCharCode(...new Uint8Array(u8)));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const rand = (n) => crypto.getRandomValues(new Uint8Array(n));

  async function supported() {
    try {
      if (!window.PublicKeyCredential || !navigator.credentials || !window.isSecureContext) return false;
      if (/^[\d.]+$|:/.test(location.hostname)) return false; // an IP address cannot be a passkey scope
      const caps = await PublicKeyCredential.getClientCapabilities?.();
      return !!caps && caps["extension:prf"] === true;
    } catch { return false; }
  }

  async function prfKey(credId) {
    const cred = await navigator.credentials.get({ publicKey: {
      challenge: rand(32), rpId: location.hostname, userVerification: "preferred",
      ...(credId ? { allowCredentials: [{ type: "public-key", id: credId }] } : {}),
      extensions: { prf: { eval: { first: PRF_SALT } } },
    } });
    const out = cred.getClientExtensionResults().prf?.results?.first;
    if (!out) throw new Error("this passkey did not return a PRF secret");
    return { key: await crypto.subtle.importKey("raw", out, "AES-GCM", false, ["encrypt", "decrypt"]), id: cred.rawId };
  }

  window.heirlinePasskey = {
    supported,
    /** Wires the #passkey section of a page. `role` names the storage slot, `getPassphrase` reads what the user typed. */
    async mount({ role, token, getPassphrase, onUnlocked }) {
      const $ = (id) => document.getElementById(id);
      if (!(await supported())) return; // hidden: no passkey option when PRF is unavailable
      const slot = `heirline-passkey-${role}`;
      const msg = (t) => ($("passkey-msg").textContent = t);
      const paint = () => {
        const on = !!localStorage.getItem(slot);
        $("passkey-unlock-btn").hidden = !on;
        $("passkey-disable-btn").hidden = !on;
        $("passkey-enable-btn").hidden = on;
      };
      $("passkey").hidden = false;
      paint();
      $("passkey-enable-btn").onclick = async () => {
        try {
          const passphrase = getPassphrase();
          if (passphrase.length < 8) return msg("Type your passphrase above first.");
          const made = await navigator.credentials.create({ publicKey: {
            challenge: rand(32), rp: { name: "Heirline (local)", id: location.hostname },
            user: { id: rand(16), name: "heirline-local", displayName: "Heirline local key store" },
            pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
            authenticatorSelection: { residentKey: "preferred", userVerification: "preferred" },
            extensions: { prf: {} },
          } });
          if (!made.getClientExtensionResults().prf?.enabled) throw new Error("this passkey does not support PRF");
          const { key, id } = await prfKey(made.rawId);
          const iv = rand(12);
          const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(passphrase));
          localStorage.setItem(slot, JSON.stringify({ id: b64(id), iv: b64(iv), ct: b64(ct) }));
          msg("Passkey enabled (experimental). Your passphrase and 24 words still work.");
          paint();
        } catch (e) { msg(e.message); }
      };
      $("passkey-unlock-btn").onclick = async () => {
        try {
          const saved = JSON.parse(localStorage.getItem(slot));
          const { key } = await prfKey(unb64(saved.id));
          const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(saved.iv) }, key, unb64(saved.ct));
          const r = await fetch("/api/unlock", { method: "POST", headers: { "x-heirline-token": token, "content-type": "application/json" }, body: JSON.stringify({ passphrase: new TextDecoder().decode(plain) }) });
          if (!r.ok) throw new Error((await r.json()).error);
          msg("Unlocked with passkey.");
          await onUnlocked();
        } catch (e) { msg(`Passkey unlock failed: ${e.message}. Use your passphrase.`); }
      };
      $("passkey-disable-btn").onclick = () => { localStorage.removeItem(slot); msg("Passkey removed from this browser. Passphrase and 24 words are unchanged."); paint(); };
    },
  };
})();
