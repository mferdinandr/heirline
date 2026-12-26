export interface Parsed {
  positionals: string[];
  flags: Record<string, string | true>;
}

/** `--flag value`, `--flag=value`, or a bare `--flag` (boolean). Everything else is positional. */
export function parseArgs(argv: string[]): Parsed {
  const positionals: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      positionals.push(a);
      continue;
    }
    const eq = a.indexOf("=");
    if (eq > 0) flags[a.slice(2, eq)] = a.slice(eq + 1);
    else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith("--")) flags[a.slice(2)] = argv[++i];
    else flags[a.slice(2)] = true;
  }
  return { positionals, flags };
}

export function str(f: Parsed["flags"], name: string): string | undefined {
  const v = f[name];
  return typeof v === "string" ? v : undefined;
}
export function need(f: Parsed["flags"], name: string): string {
  const v = str(f, name);
  if (!v) throw new CliError(`missing --${name}`);
  return v;
}
export function num(f: Parsed["flags"], name: string, dflt: number): number {
  const v = str(f, name);
  if (v === undefined) return dflt;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new CliError(`--${name} must be a non-negative number`);
  return n;
}

/** A user-facing error: printed as one line, exit code 1, no stack trace. */
export class CliError extends Error {}
