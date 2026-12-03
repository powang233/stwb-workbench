import { build } from "esbuild";
import { cp, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

await mkdir(join(__dirname, "runtime"), { recursive: true });

await build({
  entryPoints: [join(root, "packages", "task-server", "dist", "cli.js")],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  outfile: join(__dirname, "runtime", "task-server.mjs"),
  logLevel: "info",
  minify: false,
  sourcemap: false
});

await cp(join(root, "packages", "workbench-ui", "dist"), join(__dirname, "ui-dist"), {
  recursive: true
});

console.log("[electron] runtime bundle + ui-dist ready");