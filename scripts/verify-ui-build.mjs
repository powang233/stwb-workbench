import { access, readdir, readFile, stat } from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";

const dist = path.resolve("packages/workbench-ui/dist");
const indexFile = path.join(dist, "index.html");
const assetsDir = path.join(dist, "assets");

await access(indexFile, constants.R_OK);
await access(assetsDir, constants.R_OK);

const html = await readFile(indexFile, "utf8");
if (!html.includes('id="root"')) {
  throw new Error("UI build gate failed: dist/index.html is missing #root");
}

const assets = await readdir(assetsDir);
const jsAssets = assets.filter((name) => name.endsWith(".js"));
if (!jsAssets.length) {
  throw new Error("UI build gate failed: no JavaScript bundle was emitted");
}

for (const name of jsAssets) {
  const info = await stat(path.join(assetsDir, name));
  if (info.size === 0) throw new Error(`UI build gate failed: empty asset ${name}`);
}

console.log(`UI build gate passed: ${jsAssets.length} JavaScript bundle(s)`);
