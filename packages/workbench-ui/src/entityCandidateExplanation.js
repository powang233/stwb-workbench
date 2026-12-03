function textShape(value){const text=String(value||"").trim();if(!text)return "EMPTY";if(/^[+-]?(?:\d+(?:\.\d+)?|0x[0-9a-f]+)$/iu.test(text))return "NUMBER";if(/(?:[\\/]|\.[A-Za-z0-9]{2,5}$)/u.test(text))return "RESOURCE";if(/^[A-Za-z_][\w.-]*$/u.test(text))return "IDENT";if(/[\p{L}\p{M}]/u.test(text)&&[...text].length<=24)return "SHORT_LANGUAGE_TOKEN";return "TEXT";}
export function explainEntityCandidate(candidate,{structuralCandidates=[],cooccurrenceEdges=[]}={}){
 const reasons=[],warnings=[];const origin=candidate.origin||((candidate.id||"").startsWith("term-")?"WRAPPED_TERM_DISCOVERY":"CLASSIFIED_ENTITY");
 if(origin==="CLASSIFIED_ENTITY")reasons.push(candidate.kind==="PERSON"?"筛查片段被分类为人物实体（SPEAKER）":"筛查片段被分类为术语实体（TERM）");
 if(origin==="WRAPPED_TERM_DISCOVERY")reasons.push("文本位于术语包裹符中，并达到重复出现门槛");
 if(candidate.count>1)reasons.push(`在项目中出现 ${candidate.count} 次`);
 if(candidate.documentCount>1)reasons.push(`跨 ${candidate.documentCount} 个文档出现`);
 if(candidate.status==="LINKED")reasons.push("已与术语库条目或别名关联");
 const structural=structuralCandidates.filter(item=>item.value===candidate.source);for(const item of structural.slice(0,3))reasons.push(`结构簇 ${item.clusterId} 中有 ${item.evidenceCount} 条 ${item.role} 人工证据`);
 const edges=cooccurrenceEdges.filter(edge=>edge.text===candidate.source);for(const edge of edges.slice(0,3))reasons.push(`同文本也出现在 ${edge.pairCommandFamily} 的命名键位置（支持权重 ${edge.weight}）`);
 if(!structural.length&&!edges.length)warnings.push("当前没有结构传播或跨结构共现证据");
 if(candidate.status==="SUSPECTED")warnings.push("仍是待确认候选，不会自动写入正式术语库");
 return {origin,reasons,warnings,shape:textShape(candidate.source)};
}
export function explainEntityExclusion(value,{ignored=false,lockedConflict=false,hasManualEvidence=false}={}){
 const shape=textShape(value),reasons=[];
 if(ignored)reasons.push("该候选已被人工标记为误判或忽略");
 if(shape==="NUMBER")reasons.push("数值形态不适合作为人物或普通术语候选");
 if(shape==="RESOURCE")reasons.push("路径或资源形态被排除为术语候选");
 if(shape==="IDENT")reasons.push("纯标识符形态缺少语言文本证据");
 if(lockedConflict)reasons.push("与锁定的自定义术语条目冲突，自动学习不能覆盖");
 if(!hasManualEvidence&&!reasons.length)reasons.push("尚无人工实体审核、稳定结构角色或重复术语证据");
 return {shape,reasons,excluded:reasons.length>0};
}
