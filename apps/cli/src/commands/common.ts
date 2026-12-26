import { signAction, type ActionParams } from "@heirline/core";
import type { VaultState } from "@heirline/relayer";
import type { Ctx } from "../ctx.js";

/** Read the vault nonce, sign one owner/heir action with the given key, and send it. The secret key stays inside `signAction`. */
export async function signAndSend(
  c: Ctx,
  o: { method: string; vault: string; params: (st: VaultState) => ActionParams; key: { publicKey: Uint8Array; secretKey: Uint8Array }; windowSeconds?: number },
): Promise<string> {
  const st = await c.reader.readState(o.vault);
  const params = signAction({ method: o.method, vault: o.vault, nonce: st.nonce, passphrase: c.networkPassphrase, params: o.params(st), key: o.key });
  return c.submitter.submit({ vault: o.vault, method: o.method, params, ...(o.windowSeconds ? { windowSeconds: o.windowSeconds } : {}) });
}

export const shuffle = <T>(xs: T[], rng: () => number): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
