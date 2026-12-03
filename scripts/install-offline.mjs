import fs from "node:fs";
import path from "node:path";
import {spawnSync} from "node:child_process";
const cache=path.resolve(process.env.STWB_NPM_CACHE||".npm-cache");
const manifestPath=path.join(cache,"stwb-cache-manifest.json");
if(!fs.existsSync(manifestPath)){console.error(`缺少离线缓存清单: ${manifestPath}`);process.exit(2)}
const manifest=JSON.parse(fs.readFileSync(manifestPath,"utf8"));
if(manifest.schema!=="stwb.npm-offline-cache.v1"){console.error("离线缓存清单版本不受支持");process.exit(2)}
const result=spawnSync("npm",["ci","--offline","--ignore-scripts","--no-audit","--no-fund",`--cache=${cache}`],{stdio:"inherit",env:{...process.env,npm_config_cache:cache,npm_config_offline:"true"}});
process.exit(result.status??1);
