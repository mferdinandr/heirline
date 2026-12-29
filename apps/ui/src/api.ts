// Talks only to the local companion program. No keys and no signing happen in the browser.
export const token = (): string => document.body.dataset.token ?? "";

export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const r = await fetch(path, { method, headers: { "x-heirline-token": token(), "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json();
  if (!r.ok) {
    // The local program makes a new token each time it starts. A tab left open from before a restart holds the old one: reload to get the new one.
    if (r.status === 403 && /token/.test(j.error ?? "") && !sessionStorage.getItem("heirline-reloaded")) {
      sessionStorage.setItem("heirline-reloaded", "1");
      location.reload();
      return new Promise<T>(() => undefined);
    }
    throw new Error(j.error === "missing or wrong token" ? "The app was restarted. Reload this page." : j.error || String(r.status));
  }
  sessionStorage.removeItem("heirline-reloaded");
  return j as T;
}

export interface Job { done: boolean; lines: string[]; error?: string }

/** Starts a job and streams its lines to `onOut` until it ends. `each` runs on every poll (used to refresh the page while a command runs). */
export async function runJob(path: string, body: unknown, onOut: (text: string) => void, o: { pollMs?: number; each?: () => unknown } = {}): Promise<Job> {
  onOut("running...");
  const { jobId } = await api<{ jobId: string }>("POST", path, body);
  for (;;) {
    const j = await api<Job>("GET", `/api/job/${jobId}`);
    onOut(j.lines.join("\n") + (j.error ? `\nERROR: ${j.error}` : ""));
    if (j.done) return j;
    await new Promise((r) => setTimeout(r, o.pollMs ?? 400));
    await o.each?.();
  }
}

export const errText = (e: unknown): string => (e instanceof Error ? e.message : String(e));
