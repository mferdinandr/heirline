import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(process.cwd(), "..", "ui", "src");
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
/** Source text of the React app. Tests scan this, since the served bundle is minified. */
export const uiFiles = (): string[] => walk(root);
export const uiSrc = (...names: string[]): string => (names.length ? names.map((n) => join(root, n)) : uiFiles()).map((f) => readFileSync(f, "utf8")).join("\n");
