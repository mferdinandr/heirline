import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { InviteExpired, InviteUsed } from "@heirline/core";

interface Slot {
  exp: number;
  sealed?: unknown; // opaque encrypted response; the relayer cannot read it
}

export class InviteUnknown extends Error {
  constructor() {
    super("InviteUnknown: no such invite");
  }
}

/** Mailbox for invite responses. Stores only opaque ciphertext and expiry, never keys or identities. */
export class InviteInbox {
  private slots = new Map<string, Slot>();
  constructor(private readonly file?: string) {
    if (file && existsSync(file)) this.slots = new Map(Object.entries(JSON.parse(readFileSync(file, "utf8")) as Record<string, Slot>));
  }
  private save() {
    if (this.file) writeFileSync(this.file, JSON.stringify(Object.fromEntries(this.slots)));
  }
  register(id: string, exp: number, now: number, maxTtlSec = 30 * 86_400) {
    if (!/^[0-9a-f]{32}$/.test(id)) throw new Error("bad invite id");
    if (exp <= now || exp > now + maxTtlSec) throw new Error("expiry must be in the future and within 30 days");
    if (this.slots.has(id)) throw new Error("invite already registered");
    this.slots.set(id, { exp });
    this.save();
  }
  /** Single use: the first response wins, later ones fail. */
  submit(id: string, sealed: unknown, now: number) {
    const s = this.slots.get(id);
    if (!s) throw new InviteUnknown();
    if (now >= s.exp) throw new InviteExpired();
    if (s.sealed !== undefined) throw new InviteUsed();
    s.sealed = sealed;
    this.save();
  }
  get(id: string): { state: "pending" | "accepted"; sealed?: unknown } {
    const s = this.slots.get(id);
    if (!s) throw new InviteUnknown();
    return s.sealed === undefined ? { state: "pending" } : { state: "accepted", sealed: s.sealed };
  }
  revoke(id: string) {
    this.slots.delete(id);
    this.save();
  }
}
