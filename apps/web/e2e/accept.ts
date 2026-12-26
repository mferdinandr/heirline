// Test helper (run with tsx): the heir side of an invite, in a throwaway home. Usage: tsx e2e/accept.ts <link> <home>
import { buildCtx, parseArgs, run } from "@heirline/cli";

const [link, home] = process.argv.slice(2);
const p = parseArgs(["invite", "accept", link, "--home", home]);
await run(buildCtx(p, { ...process.env, HEIRLINE_PASSPHRASE: "heir test passphrase" }, { capture: true }), p);
console.log("accepted");
