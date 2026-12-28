import { useEffect, useState } from "react";
import { Button, Group, Text } from "@mantine/core";
import { IconFingerprint } from "@tabler/icons-react";
import { token } from "./api";

// EXPERIMENTAL passkey unlock. Optional: the passphrase and the 24 words keep working with or without it.
// A passkey with the WebAuthn PRF extension gives a secret only this device and passkey can produce. It becomes an AES-GCM key that wraps
// the passphrase; only the wrapped copy is kept in this browser. Nothing here touches key derivation or the key file.
const PRF_SALT = new TextEncoder().encode("heirline/passkey-prf/v1");
const b64 = (u: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(u)));
const unb64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const rand = (n: number) => crypto.getRandomValues(new Uint8Array(new ArrayBuffer(n)));

async function supported(): Promise<boolean> {
  try {
    if (!window.PublicKeyCredential || !navigator.credentials || !window.isSecureContext) return false;
    if (/^[\d.]+$|:/.test(location.hostname)) return false; // a passkey cannot be tied to an IP address
    const caps = await (PublicKeyCredential as unknown as { getClientCapabilities?: () => Promise<Record<string, boolean>> }).getClientCapabilities?.();
    return !!caps && caps["extension:prf"] === true;
  } catch { return false; }
}

async function prfKey(credId?: Uint8Array<ArrayBuffer>) {
  const cred = (await navigator.credentials.get({ publicKey: {
    challenge: rand(32), rpId: location.hostname, userVerification: "preferred",
    ...(credId ? { allowCredentials: [{ type: "public-key" as const, id: credId }] } : {}),
    extensions: { prf: { eval: { first: PRF_SALT } } } as AuthenticationExtensionsClientInputs,
  } })) as PublicKeyCredential;
  const out = (cred.getClientExtensionResults() as { prf?: { results?: { first?: ArrayBuffer } } }).prf?.results?.first;
  if (!out) throw new Error("this passkey did not return a PRF secret");
  return { key: await crypto.subtle.importKey("raw", out, "AES-GCM", false, ["encrypt", "decrypt"]), id: new Uint8Array(cred.rawId) };
}

export function PasskeyBox({ role, getPassphrase, onUnlocked }: { role: string; getPassphrase: () => string; onUnlocked: () => Promise<void> | void }) {
  const slot = `heirline-passkey-${role}`;
  const [ok, setOk] = useState(false);
  const [on, setOn] = useState(!!localStorage.getItem(slot));
  const [msg, setMsg] = useState("");
  useEffect(() => { supported().then(setOk); }, []);
  if (!ok) return null; // hidden when PRF is unavailable

  const enable = async () => {
    try {
      const passphrase = getPassphrase();
      if (passphrase.length < 8) return setMsg("Type your passphrase above first.");
      const made = (await navigator.credentials.create({ publicKey: {
        challenge: rand(32), rp: { name: "Heirline (local)", id: location.hostname },
        user: { id: rand(16), name: "heirline-local", displayName: "Heirline local key store" },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { residentKey: "preferred", userVerification: "preferred" },
        extensions: { prf: {} } as AuthenticationExtensionsClientInputs,
      } })) as PublicKeyCredential;
      if (!(made.getClientExtensionResults() as { prf?: { enabled?: boolean } }).prf?.enabled) throw new Error("this passkey does not support PRF");
      const { key, id } = await prfKey(new Uint8Array(made.rawId));
      const iv = rand(12);
      const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(passphrase));
      localStorage.setItem(slot, JSON.stringify({ id: b64(id), iv: b64(iv), ct: b64(ct) }));
      setOn(true);
      setMsg("Passkey enabled (experimental). Your passphrase and 24 words still work.");
    } catch (e) { setMsg((e as Error).message); }
  };
  const unlock = async () => {
    try {
      const saved = JSON.parse(localStorage.getItem(slot)!);
      const { key } = await prfKey(unb64(saved.id));
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(saved.iv) }, key, unb64(saved.ct));
      const r = await fetch("/api/unlock", { method: "POST", headers: { "x-heirline-token": token(), "content-type": "application/json" }, body: JSON.stringify({ passphrase: new TextDecoder().decode(plain) }) });
      if (!r.ok) throw new Error((await r.json()).error);
      setMsg("Unlocked with passkey.");
      await onUnlocked();
    } catch (e) { setMsg(`Passkey unlock failed: ${(e as Error).message}. Use your passphrase.`); }
  };
  const disable = () => { localStorage.removeItem(slot); setOn(false); setMsg("Passkey removed from this browser. Passphrase and 24 words are unchanged."); };

  return (
    <div id="passkey" style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid #d3e0e2" }}>
      <Text fz="sm" c="ink.6"><strong>Passkey unlock (experimental).</strong> Optional shortcut for this browser only. Your passphrase and 24 words stay the way to recover.</Text>
      <Group mt="xs">
        {!on && <Button id="passkey-enable-btn" variant="light" leftSection={<IconFingerprint size={18} />} onClick={enable}>Enable passkey</Button>}
        {on && <Button id="passkey-unlock-btn" leftSection={<IconFingerprint size={18} />} onClick={unlock}>Unlock with passkey</Button>}
        {on && <Button id="passkey-disable-btn" variant="default" onClick={disable}>Remove passkey</Button>}
      </Group>
      <Text id="passkey-msg" fz="sm" c="ink.6" mt={6}>{msg}</Text>
    </div>
  );
}
