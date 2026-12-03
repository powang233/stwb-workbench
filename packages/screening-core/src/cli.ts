#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { decodeDocument } from "./io/document.js";
import { screenDocument } from "./pipeline.js";
import { parseProjectProfile, serializeProjectProfile } from "./profile.js";
import { buildDiagnosticReport } from "./report.js";

const args=process.argv.slice(2);
const input=args[0];
if(!input){console.error("用法: stwb-screen <input> [report.json] [--profile profile.json] [--export-profile out.json]");process.exit(2);}
const reportPath=args[1]&&!args[1]!.startsWith("--")?args[1]!:`${basename(input)}.stwb.json`;
const option=(name:string)=>{const i=args.indexOf(name);return i>=0?args[i+1]:undefined;};
const profilePath=option("--profile");
const exportPath=option("--export-profile");
const bytes=await readFile(input);
const doc=decodeDocument(bytes,input);
const projectProfile=profilePath?parseProjectProfile(await readFile(profilePath,"utf8")):undefined;
const pkg=screenDocument(doc,projectProfile?{projectProfile}:{});
const diagnosticReport=buildDiagnosticReport(pkg);
await writeFile(reportPath,JSON.stringify({package:pkg,diagnosticReport},null,2),"utf8");
if(exportPath)await writeFile(exportPath,serializeProjectProfile(pkg.discoveredProfile),"utf8");
console.log(`完成: ${reportPath}`);
console.log(`翻译单元: ${pkg.translationUnits.length}, 保护项: ${Object.keys(pkg.placeholders).length}, UNKNOWN: ${diagnosticReport.summary.unknownSegments}`);
