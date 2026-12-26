export type AlertKind = "reminder" | "overdue" | "claim_opened";

export interface Alert {
  kind: AlertKind;
  shard: string;
  /** Contact handles the user chose (owner, guardians). The keeper stores nothing else about people. */
  to: string[];
  message: string;
  /** Unix seconds when the owner must check in by (reminder, overdue). */
  dueAt?: number;
}

export interface Notifier {
  send(a: Alert): Promise<void>;
}

export class ConsoleNotifier implements Notifier {
  constructor(private readonly log: (s: string) => void = console.log) {}
  async send(a: Alert) {
    this.log(`[keeper] ${a.kind} shard=${a.shard} to=${a.to.join(",") || "(nobody configured)"} :: ${a.message}`);
  }
}

/** POSTs the alert as JSON. Point it at a chat webhook or your own mailer. */
export class WebhookNotifier implements Notifier {
  constructor(private readonly url: string, private readonly f: typeof fetch = fetch) {}
  async send(a: Alert) {
    const r = await this.f(this.url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(a) });
    if (!r.ok) throw new Error(`webhook answered ${r.status}`);
  }
}

/** Email is NOT implemented (belum selesai). It only logs, so nobody believes mail was sent. */
export class EmailStubNotifier implements Notifier {
  constructor(private readonly log: (s: string) => void = console.log) {}
  async send(a: Alert) {
    this.log(`[keeper] EMAIL NOT SENT (stub, not implemented): ${a.kind} for ${a.to.join(",")}`);
  }
}

export class MemoryNotifier implements Notifier {
  readonly sent: Alert[] = [];
  async send(a: Alert) {
    this.sent.push(a);
  }
}
