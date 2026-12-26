import { bytesToHex } from "@noble/hashes/utils.js";

export interface OutOptions {
  json: boolean;
  /** Always-on honesty labels, e.g. "testnet", "DEMO timers", "MOCK pool". */
  labels: string[];
  write?: (s: string) => void;
  verbose?: boolean;
}

/**
 * Single exit for everything the CLI prints. Registered secrets (seed hex, recovery words, secret keys) are
 * redacted from any text before it is written, as a second line of defence behind code that simply never prints them.
 */
export class Out {
  readonly lines: string[] = [];
  private secrets: string[] = [];
  private readonly write: (s: string) => void;
  constructor(readonly o: OutOptions) {
    this.write = o.write ?? ((s) => process.stdout.write(s + "\n"));
  }
  guard(secret: Uint8Array | string): void {
    const s = typeof secret === "string" ? secret : bytesToHex(secret);
    if (s.length >= 8) this.secrets.push(s);
  }
  private clean(text: string): string {
    return this.secrets.reduce((t, s) => t.split(s).join("[redacted]"), text);
  }
  private emit(text: string) {
    const t = this.clean(text);
    this.lines.push(t);
    this.write(t);
  }
  banner(): void {
    if (!this.o.json && this.o.labels.length) this.emit(`[${this.o.labels.join(" | ")}]`);
  }
  /** Human text (ignored with --json). */
  line(text = ""): void {
    if (!this.o.json) this.emit(text);
  }
  /** Extra detail, only with --verbose. */
  debug(text: string): void {
    if (this.o.verbose && !this.o.json) this.emit(`  . ${text}`);
  }
  /** Machine output (printed only with --json). BigInt becomes a decimal string. */
  result(data: Record<string, unknown>): void {
    if (this.o.json) this.emit(JSON.stringify({ labels: this.o.labels, ...data }, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));
  }
  /** The ONLY way to print a secret: explicit backup display. Bypasses redaction on purpose. */
  reveal(text: string): void {
    this.lines.push("[revealed secret omitted from log]");
    this.write(text);
  }
}
