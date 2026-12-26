import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { SubmitRequest } from "./policy.js";

/** n distinct random times (ms) inside [startMs, startMs + windowSec*1000]. */
export function jitterTimes(n: number, startMs: number, windowSec: number, rng: () => number = Math.random): number[] {
  const span = Math.max(0, Math.floor(windowSec * 1000));
  if (n > span + 1) throw new Error("window too small for distinct times");
  const out = new Set<number>();
  while (out.size < n) out.add(startMs + Math.floor(rng() * (span + 1)));
  return [...out].sort((a, b) => a - b);
}

export interface QueueItem {
  id: string;
  runAt: number;
  request: SubmitRequest;
}

/**
 * Queue persisted to a JSON file only so it survives restarts. Nothing in it is secret:
 * requests are already-signed actions. Each item gets its own random delay inside its window.
 */
export class JitterQueue {
  private items: QueueItem[] = [];
  private seq = 0;
  constructor(private readonly file?: string, private readonly rng: () => number = Math.random) {
    if (file && existsSync(file)) {
      this.items = JSON.parse(readFileSync(file, "utf8")) as QueueItem[];
      this.seq = this.items.length;
    }
  }
  enqueue(request: SubmitRequest, nowMs: number): QueueItem {
    const window = request.windowSeconds ?? 0;
    const taken = new Set(this.items.map((i) => i.runAt));
    let runAt = nowMs + Math.floor(this.rng() * (window * 1000 + 1));
    while (taken.has(runAt)) runAt += 1; // keep times distinct
    const item: QueueItem = { id: `q${Date.now().toString(36)}${++this.seq}`, runAt, request };
    this.items.push(item);
    this.save();
    return item;
  }
  due(nowMs: number): QueueItem[] {
    return this.items.filter((i) => i.runAt <= nowMs).sort((a, b) => a.runAt - b.runAt);
  }
  remove(id: string): void {
    this.items = this.items.filter((i) => i.id !== id);
    this.save();
  }
  get size(): number {
    return this.items.length;
  }
  list(): QueueItem[] {
    return [...this.items];
  }
  private save(): void {
    if (this.file) writeFileSync(this.file, JSON.stringify(this.items));
  }
}
