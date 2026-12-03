/** Compatibility sentinel for components that still carry historical evidence fields.
 * The original learning automation algorithm was removed. It can never suggest,
 * preclassify, fast-confirm, or auto-apply anything.
 */
export interface LearningAutomationDecision{tier:"OBSERVE"|"SUGGEST"|"FAST_CONFIRM"|"AUTO_ELIGIBLE";confidence:number;maySuggest:false;mayPreclassify:false;requiresHumanConfirmation:true;mayAutoApply:false;sampleRate:number;reasons:string[];}
export function learningAutomationDecision(_evidence:unknown):LearningAutomationDecision{return {tier:"OBSERVE",confidence:0,maySuggest:false,mayPreclassify:false,requiresHumanConfirmation:true,mayAutoApply:false,sampleRate:1,reasons:["原学习自动化算法已删除；仅主动结构学习可执行批量判断"]};}
