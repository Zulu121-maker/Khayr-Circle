import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const entry = process.argv[2] ?? "support.integration.test.ts";
const out = fileURLToPath(new URL(`../node_modules/.cache/${entry}.mjs`, import.meta.url));
await build({
  entryPoints: [fileURLToPath(new URL(`./${entry}`, import.meta.url))],
  outfile: out, bundle: true, platform: "node", format: "esm", external: ["pg-native", "pino"],
  banner: { js: "import { createRequire as testRequire } from 'node:module'; const require = testRequire(import.meta.url);" },
  logLevel: "warning",
});
const result = spawnSync(process.execPath, ["--test", out], { stdio: "inherit", env: process.env });
process.exitCode = result.status ?? 1;
