import {applyActiveAnchorShadow} from "./anchor-activation.js";
import {buildProtection} from "./protection.js";
import {buildStructureFingerprint,compareFingerprints} from "./fingerprint.js";
import type {AnchorActivePackageResult,AnchorModelState,ScreeningOptions,ScreeningPackage} from "./types.js";

export function buildActiveAnchorPackage(baseline:ScreeningPackage,state:AnchorModelState,options:ScreeningOptions):AnchorActivePackageResult{
 const errors:string[]=[];
 if(!baseline.anchorShadow){errors.push("基线筛查包缺少影子报告");return {ok:false,errors};}
 if(!baseline.sourceText){errors.push("基线筛查包缺少源文本，不能重建活动模型输出");return {ok:false,errors};}
 if(state.activeRevision===null){errors.push("当前没有已激活的模型 revision");return {ok:false,errors};}
 let learned;
 try{learned=applyActiveAnchorShadow(baseline.segments,baseline.anchorShadow,state);}catch(error){errors.push(error instanceof Error?error.message:String(error));return {ok:false,errors};}
 const protection=buildProtection(baseline.sourceText,learned,options);
 const learnedFingerprint=buildStructureFingerprint(baseline.sourceText);errors.push(...compareFingerprints(baseline.sourceFingerprint,learnedFingerprint));
 const segmentById=new Map(learned.map(x=>[x.id,x]));for(const unit of protection.translationUnits){const segment=segmentById.get(unit.segmentId);if(!segment||segment.start!==unit.start||segment.end!==unit.end||segment.raw!==unit.source)errors.push(`学习翻译单元与分段不一致: ${unit.id}`);}
 const expected=learned.length?learned.map(x=>x.raw).join(""):baseline.sourceText;if(expected!==baseline.sourceText)errors.push("学习分段无法无损重组源文本");
 if(errors.length)return {ok:false,errors};
 const pkg:ScreeningPackage={...baseline,segments:learned,diagnostics:[...baseline.diagnostics,`已应用项目学习模型 revision ${state.activeRevision}`],stats:{...baseline.stats,translationUnits:protection.translationUnits.length,protectedItems:Object.keys(protection.placeholders).length},...protection,activeModelRevision:state.activeRevision};
 return {ok:true,errors:[],package:pkg,diff:{baselineTranslationUnits:baseline.translationUnits.length,activeTranslationUnits:pkg.translationUnits.length,baselineProtectedItems:Object.keys(baseline.placeholders).length,activeProtectedItems:Object.keys(pkg.placeholders).length,changedSegments:baseline.anchorShadow.changes.length}};
}
