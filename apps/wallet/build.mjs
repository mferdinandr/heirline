import { build } from "esbuild";
await build({
  entryPoints: ["src/index.js"], bundle: true, format: "esm", minify: true, platform: "browser", target: "es2022",
  outfile: "../web/public/wallet-bundle.js", define: { "process.env.NODE_ENV": '"production"' }, logLevel: "info",
});
