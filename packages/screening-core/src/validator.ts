import type { AppliedTranslation, ScreeningPackage, ValidationResult } from "./types.js";
import { checksum } from "./protection.js";
import { buildStructureFingerprint, compareFingerprints } from "./fingerprint.js";
import { compareInlineTokens } from "./inline-token-guard.js";
import { validateReplacementSafety } from "./replacement-safety.js";

/** Single-pass placeholder restoration. Avoids O(text * placeholder-count) replacements. */
export function applyTranslations(pkg:ScreeningPackage,translations:AppliedTranslation[]):ValidationResult{
  const errors:string[]=[];
  const validIds=new Set(pkg.translationUnits.map(unit=>unit.id));
  const translated=new Map<string,string>();
  for(const item of translations){
    if(!validIds.has(item.unitId)){errors.push(`未知翻译单元 ${item.unitId}`);continue;}
    if(translated.has(item.unitId)){errors.push(`重复翻译单元 ${item.unitId}`);continue;}
    translated.set(item.unitId,item.text);
  }
  const replacements=new Map<string,string>();
  for(const u of pkg.translationUnits){
    const placeholder=`${pkg.namespace}T${u.id.slice(1).padStart(6,"0")}__`;
    const value=translated.get(u.id);
    if(value===undefined){errors.push(`缺少翻译单元 ${u.id}`);continue;}
    if(checksum(u.source)!==u.sourceChecksum)errors.push(`翻译单元 ${u.id} 原文校验失败`);
    if(pkg.sourceText.slice(u.start,u.end)!==u.source)errors.push(`翻译单元 ${u.id} 原始区间不匹配`);
    if(value.includes(pkg.namespace))errors.push(`翻译单元 ${u.id} 含保留命名空间`);
    for(const issue of validateReplacementSafety(u,value))errors.push(`翻译单元 ${u.id} 替换不安全 [${issue.code}]: ${issue.message}`);
    const tokenErrors=compareInlineTokens(u.source,value);
    for(const error of tokenErrors)errors.push(`翻译单元 ${u.id} 内联符号不守恒: ${error}`);
    replacements.set(placeholder,value);
  }
  for(const [placeholder,record] of Object.entries(pkg.placeholders)){
    if(checksum(record.raw)!==record.checksum)errors.push(`保护记录校验失败 ${placeholder}`);
    replacements.set(placeholder,record.raw);
  }
  // Continue restoration when possible even after unit-level validation errors.
  // This lets the whole-document structural fingerprint report injected syntax
  // alongside the more local inline-token error.
  const parts:string[]=[]; let cursor=0; let found=0;
  while(cursor<pkg.protectedText.length){
    const at=pkg.protectedText.indexOf(pkg.namespace,cursor);
    if(at<0){parts.push(pkg.protectedText.slice(cursor));break;}
    parts.push(pkg.protectedText.slice(cursor,at));
    const end=pkg.protectedText.indexOf("__",at+pkg.namespace.length);
    if(end<0){errors.push(`未闭合占位符: ${at}`);break;}
    const placeholder=pkg.protectedText.slice(at,end+2);
    const value=replacements.get(placeholder);
    if(value===undefined){errors.push(`未知或重复损坏的占位符 ${placeholder}`);break;}
    parts.push(value); replacements.delete(placeholder); found++; cursor=end+2;
  }
  if(replacements.size)errors.push(`缺失占位符 ${replacements.size} 个`);
  if(found!==pkg.translationUnits.length+Object.keys(pkg.placeholders).length)errors.push("占位符数量不一致");
  const text=parts.join("");
  // Fingerprint the best reconstructable result even when a local guard has
  // already failed, so callers receive both local and document-level evidence.
  errors.push(...compareFingerprints(pkg.sourceFingerprint,buildStructureFingerprint(text)));
  return errors.length?{ok:false,errors}:{ok:true,errors:[],restoredText:text};
}
