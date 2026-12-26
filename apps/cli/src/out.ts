import { bytesToHex } from "@noble/hashes/utils.js";

export interface OutOptions {
  json: boolean;
  /** Always-on honesty labels, e.g. "testnet", "DEMO timers", "MOCK pool". */
  labels: string[];
  write?: (s: string) => void;
  verbose?: boolean;
  /** Keep human lines AND machine results in memory instead of printing (used by the web server). */
  capture?: boolean;
  /** Called with every captured line as it happens, e.g. to stream progress. */
  onLine?: (line: string) => void;
}

/**
 * Single exit for everything the CLI prints. Registered secrets (seed hex, recovery words, secret keys) are
 * redacted from any text before it is written, as a second line of defence behind code that simply never prints them.
 */
export class Out {
  readonly lines: string[] = [];
  readonly results: Record<string, unknown>[] = [];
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
    this.o.onLine?.(t);
    if (!this.o.capture) this.write(t);
  }
  banner(): void {
    if (!this.o.json && !this.o.capture && this.o.labels.length) this.emit(`[${this.o.labels.join(" | ")}]`);
  }
  /** Human text (ignored with --json unless capturing). */
  line(text = ""): void {
    if (!this.o.json || this.o.capture) this.emit(text);
  }
  /** Extra detail, only with --verbose. */
  debug(text: string): void {
    if (this.o.verbose && !this.o.json) this.emit(`  . ${text}`);
  }
  /** Machine output (printed only with --json). BigInt becomes a decimal string. */
  result(data: Record<string, unknown>): void {
    const full = JSON.parse(JSON.stringify({ labels: this.o.labels, ...data }, (_k, v) => (typeof v === "bigint" ? v.toString() : v))) as Record<string, unknown>;
    if (this.o.capture) {
      this.results.push(full);
      return;
    }
    if (this.o.json) this.emit(JSON.stringify({ labels: this.o.labels, ...data }, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));
  }
  /** The ONLY way to print a secret: explicit backup display. Bypasses redaction on purpose. */
  reveal(text: string): void {
    this.lines.push("[revealed secret omitted from log]");
    this.write(text);
  }
}
