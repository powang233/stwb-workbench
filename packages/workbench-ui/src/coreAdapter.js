import {mixedLanguageProfile,mixedLanguageInstruction,validateMixedLanguageTranslation,validateMixedLanguageTranslationWithOverrides,mixedLanguageSpanKey,sourceLanguageValidation,recommendProjectSourceLanguage} from "./mixedLanguage.js";
import {createCurrentProjectState} from "./projectSchema.js";
import {
  analyzeProject,
  applyTranslations,
  analyzeProjectIncrementally,
  buildFileTemplateSnapshots,
  buildUnknownReviewQueue,
  buildEntityCandidateReport,
  discoverTextTermCandidates,
  previewCommandStructureImpact,
  BUILTIN_KNOWLEDGE_CATALOG,
  applyEntityCandidateDecision,
  screeningRulesetHash,
  screeningRunId,
  migrateReviewDecisions,
  resolveStaleDecision,
  createManualCommandTemplate,
  createDecisionLog,
  decodeDocument,
  deriveProjectLifecycle,
  diffKnowledgePacks,
  discoverProjectTemplates,
  mergeReviewQueues,
  projectContentHash,
  promoteProjectTemplates,
  versionKnowledgePack,
  recordReviewDecision,
  rollbackKnowledgePack,
  previewUnknownOverrides,
  screenDocument,
  verifyVersionedKnowledgePack,
  unknownDecisionToRule,
  updateReviewQueue,
  updateReviewQueueIncrementally,
  createCommandIntentHistory,
  recordCommandIntentReview,
  observationsForCommand,
  inferCommandIntent,
  createCommandSlotHistory,
  recordCommandSlotReview,
  recordExplicitCommandSlotRole,
  entriesForSlot,
  buildCommandSlotSuggestions,
  applyCommandSlotSuggestion,
  projectRollbackStateToken,
  observeProjectStructure,
  clusterStructuralObservations,
  bindManualReviewToStructuralCluster,
  buildStructureFingerprint,
  compareFingerprints,
  parseCommandLine,
  buildCommandSlotFingerprint,
  inferRole,
} from "@stwb/screening-core";

import {validateProjectState} from "./workspaceSchema.js";


export function buildPreviewSegments(documentItem){
  if(!documentItem?.document?.text)return [];
  return screenDocument(documentItem.document,{outputMode:"diagnostic",verifyInvariants:true}).segments;
}
function projectHashFrom(screening) {
  return screening.sourceFingerprint?.hash || screening.namespace || "unsaved-project";
}

export function analyzeBytes(bytes, sourceName = "pasted-script.txt") {
  const document = decodeDocument(bytes, sourceName);
  const screening = screenDocument(document, { outputMode: "diagnostic" });
  const projectHash = projectHashFrom(screening);
  const unknownQueue = buildUnknownReviewQueue(
    document.text,
    screening.segments,
    screening.unknownReview,
    { projectHash, actor: "workbench-user" }
  );
  const reviewQueue = mergeReviewQueues(unknownQueue);
  return {
    document,
    screening,
    projectHash,
    unknownRules: [],
    reviewQueue,
    view: buildView(document, screening, reviewQueue)
  };
}

export function analyzeText(text, sourceName = "pasted-script.txt") {
  return analyzeBytes(new TextEncoder().encode(text), sourceName);
}

export function previewDecision(session, itemId, action, scope) {
  const item = session.reviewQueue.items.find(entry => entry.id === itemId);
  if (!item) throw new Error(`未找到审核项: ${itemId}`);
  const rule = unknownDecisionToRule(
    item, action, scope, "workbench-user", "UI preview",
    session.projectHash, `preview-${Date.now()}`
  );
  return { rule, impact: previewUnknownOverrides(
    session.document.text, session.screening.segments, [rule]
  ) };
}

export function applyDecision(session, itemId, action, scope) {
  const item = session.reviewQueue.items.find(entry => entry.id === itemId);
  if (!item) throw new Error(`未找到审核项: ${itemId}`);
  const rule = unknownDecisionToRule(
    item, action, scope, "workbench-user", "人工审核",
    session.projectHash, `unknown-${Date.now()}`
  );
  const unknownRules = [...session.unknownRules, rule];
  const screening = screenDocument(session.document, {
    outputMode: "diagnostic", unknownOverrideRules: unknownRules
  });
  const unknownQueue = buildUnknownReviewQueue(
    session.document.text, screening.segments, screening.unknownReview,
    { projectHash: session.projectHash, actor: "workbench-user" }
  );
  const reviewQueue = mergeReviewQueues(unknownQueue);
  return {
    ...session, screening, unknownRules, reviewQueue,
    view: buildView(session.document, screening, reviewQueue)
  };
}

function buildView(document, screening, reviewQueue) {
  return {
    fileName: document.sourceName || "未命名脚本",
    encoding: document.metadata.encoding,
    newline: document.metadata.newline,
    finalNewline: document.metadata.finalNewline,
    translationUnits: screening.translationUnits,
    diagnostics: screening.diagnostics,
    stats: screening.stats,
    reviewItems: reviewQueue.items,
    reviewSummary: reviewQueue.summary,
    lifecycle: deriveProjectLifecycle(reviewQueue, true),
    appliedUnknownRuleIds: screening.appliedUnknownRuleIds
  };
}

export async function analyzeFiles(files) {
  const documents = [];
  for (const file of files) {
    documents.push({
      id: file.webkitRelativePath || file.name,
      document: decodeDocument(new Uint8Array(await file.arrayBuffer()), file.name)
    });
  }
  return analyzeDocuments(documents);
}

function catalogForSchemas(schemas = []) {
  if (!schemas.length) return null;
  const pack={id:"reviewed-project-schema",family:"scenario",extensions:[],notes:"Reviewed parameter schemas",commandTemplates:schemas};
  return {pack,catalog:{version:1,packs:[...BUILTIN_KNOWLEDGE_CATALOG.packs,pack]}};
}


function buildGenericCommandReviewItems(documents,existingItems=[]){
  const occupied=new Set(existingItems.flatMap(item=>(item.unknown?.occurrences||[]).map(entry=>`${entry.documentId}:${entry.start}:${entry.end}`)));
  const groups=new Map();
  for(const documentItem of documents){
    const text=documentItem.document.text;
    const rows=[];let offset=0;let number=1;
    for(const chunk of text.split("\n")){
      const content=chunk.endsWith("\r")?chunk.slice(0,-1):chunk;
      const lineStart=offset,lineEnd=offset+content.length;
      rows.push({number:number++,content,start:lineStart,end:lineEnd});
      offset=lineStart+chunk.length+1;
    }
    for(const row of rows){
      const line=row.content;
      const parsed=parseCommandLine(line);
      if(!parsed)continue;
      for(const argument of parsed.arguments){
        if(argument.valueStart===undefined||argument.valueEnd===undefined)continue;
        const raw=line.slice(argument.valueStart,argument.valueEnd),start=row.start+argument.valueStart,end=row.start+argument.valueEnd;
        if(!raw.trim()||occupied.has(`${documentItem.id}:${start}:${end}`))continue;
        const quoted=Boolean(argument.open),hasLanguage=/[\p{L}\p{M}]/u.test(raw),resourceLike=/(?:[\\/]|\.(?:png|jpe?g|webp|ogg|wav|mp3|flac|mp4|webm|json|txt|ks|rpy|js|ts)$)/iu.test(raw),identifier=/^[A-Za-z_][\w.-]*$/u.test(raw),numeric=/^[+-]?(?:\d+(?:\.\d+)?|0x[0-9a-f]+)$/iu.test(raw);
        if(numeric||resourceLike||(!quoted&&identifier)||!hasLanguage)continue;
        const fp=buildCommandSlotFingerprint(parsed,argument);
        const radius=140,leftStart=Math.max(0,start-radius),rightEnd=Math.min(text.length,end+radius);
        const contextStartLine=Math.max(1,row.number-3),contextEndLine=Math.min(rows.length,row.number+3);
        const contextBlock=rows.slice(contextStartLine-1,contextEndLine).map((value,index)=>`${contextStartLine+index}: ${value.content}`).join("\n");
        const occurrence={documentId:documentItem.id,segmentId:`offset:${start}-${end}`,start,end,line:row.number,raw,rawLine:line,leftContext:text.slice(leftStart,start),rightContext:text.slice(end,rightEnd),contextBlock,contextStartLine,contextEndLine};
        const groupKey=`${parsed.token}|${fp.contextKey}`;
        let group=groups.get(groupKey);
        if(!group){group={token:parsed.token,fp,values:[],occurrences:[]};groups.set(groupKey,group);}
        group.values.push(raw);
        group.occurrences.push(occurrence);
      }
    }
  }
  const items=[];
  for(const group of groups.values()){
    const token=group.token,fp=group.fp,values=group.values,occurrences=group.occurrences;
    const role=inferRole(fp.kind==="named"?fp.name:undefined,values.filter(Boolean));
    const primary=role==="TEXT"||role==="TERM"?"TEXT_OUTPUT":role==="SPEAKER"?"ENTITY_REFERENCE":"UNKNOWN";
    const slot={key:fp.key,contextKey:fp.contextKey,commandFamily:fp.commandFamily,kind:fp.kind,valueShape:fp.valueShape,argumentCount:fp.argumentCount,index:fp.absoluteIndex,quotedIndex:fp.quotedIndex,indexFromEnd:fp.indexFromEnd,leftType:fp.leftType,rightType:fp.rightType};
    const first=occurrences[0];
    const unknown={scope:"SEGMENT",raw:first.raw,leftContext:first.leftContext,rightContext:first.rightContext,shape:`GENERIC:${fp.commandFamily}:${fp.key}:${fp.valueShape}`,normalizedShape:`GENERIC:${fp.commandFamily}:${fp.key}:${fp.valueShape}`,count:occurrences.length,samples:[...new Set(values.filter(Boolean))].slice(0,5),occurrences,role,commandIntent:{command:token,primary,confidence:primary==="UNKNOWN"?0:1,ambiguous:primary==="UNKNOWN",hypotheses:[],slot}};
    items.push({id:`generic-command:${token}:${fp.key}`,kind:"UNKNOWN_ITEM",token:first.raw,status:"GENERIC_COMMAND_ARGUMENT",reason:`未学习指令 ${token} 的参数角色（${occurrences.length} 处样本，量化角色 ${role}），请确认是正文、实体、资源还是数据`,risk:"MEDIUM",actions:["CLASSIFY_UNKNOWN","PROTECT_UNKNOWN","KEEP_UNKNOWN"],unknown});
  }
  return items;
}

function buildParameterUnknownQueue(documents, analysis, projectHash) {
  const items=[];
  for (const documentItem of documents) {
    const pkg=analysis.packages[documentItem.id];
    if (!pkg) continue;
    for (const evidence of pkg.knowledgeEvidence||[]) {
      const marker=":unknown-parameter:";const at=evidence.indexOf(marker);if(at<0)continue;
      const prefix=evidence.slice(0,at);const name=evidence.slice(at+marker.length);const token=prefix.split(":").at(-1)||"unknown-command";
      const id=`parameter:${documentItem.id}:${token}:${name}`;
      if(items.some(x=>x.id===id))continue;
      items.push({id,kind:"UNKNOWN_ITEM",token:`${token}.${name}`,status:"UNKNOWN_PARAMETER",reason:`${token} 出现未收录参数 ${name}，其余已知参数仍按现有语法编译`,risk:"MEDIUM",actions:["CLASSIFY_UNKNOWN","PROTECT_UNKNOWN","KEEP_UNKNOWN"],unknown:{scope:"NORMALIZED_SHAPE",shape:`PARAMETER:${token}:${name}`,count:1,samples:[name]},parameterProposal:{command:token,name,mode:"named",suggestedRole:"PROTECTED",cardinality:"0..1",documentId:documentItem.id}});
    }
  }
  items.push(...buildGenericCommandReviewItems(documents,items));
  return {version:1,items,summary:{high:0,medium:items.length,low:0}};
}

export function analyzeDocuments(documents, acceptedSchemas = []) {
  if (!documents.length) throw new Error("至少需要一个项目文件");
  const schemaCatalog=catalogForSchemas(acceptedSchemas);
  const analysis = analyzeProject(documents, {
    outputMode: "diagnostic",
    retainProjectPackages: true,
    ...(schemaCatalog?{knowledgeCatalog:schemaCatalog.catalog,enabledKnowledgePackIds:[schemaCatalog.pack.id]}:{})
  });
  const projectHash = projectContentHash(documents);
  const queues = [];
  for (const item of documents) {
    const pkg = analysis.packages[item.id];
    if (!pkg) continue;
    queues.push(buildUnknownReviewQueue(
      item.document.text, pkg.segments, pkg.unknownReview,
      { projectHash, actor: "workbench-user", documentId: item.id }
    ));
  }
  const parameterQueue=buildParameterUnknownQueue(documents,analysis,projectHash);
  const reviewQueue = annotateProjectImpact(mergeReviewQueues(...queues,parameterQueue),analysis);
  const snapshots = buildFileTemplateSnapshots(documents);
  const entityCandidates = buildEntityCandidateReport(documents, analysis.packages, []);
  return createCurrentProjectState({
    documents, analysis, projectHash, reviewQueue, snapshots, entityCandidates, acceptedSchemas,
    decisionLog: createDecisionLog(projectHash),
    commandIntentHistory: createCommandIntentHistory(),
    commandSlotHistory: createCommandSlotHistory(),
    lifecycle: deriveProjectLifecycle(reviewQueue, true),
    unknownRules:[]
  });
}

export function refreshEntityCandidates(project, glossary = [], ignoredCandidateIds = []) {
  if (!project?.analysis?.packages) return { version: 1, items: [], summary: { persons: 0, terms: 0, linked: 0, suspected: 0 } };
  const classified = buildEntityCandidateReport(project.documents, project.analysis.packages, glossary);
  const discovered = discoverTextTermCandidates(project.documents, project.analysis.packages, glossary);
  const byId = new Map([...classified.items.map(item=>({...item,origin:"CLASSIFIED_ENTITY"})), ...discovered.items.map(item=>({...item,origin:"WRAPPED_TERM_DISCOVERY"}))].map(item => [item.id, item]));
  const ignored = new Set(ignoredCandidateIds);
  const items = [...byId.values()].filter(item=>!ignored.has(item.id)).sort((a,b) => b.count-a.count || a.source.localeCompare(b.source));
  return {version:1,items,summary:{persons:items.filter(x=>x.kind==="PERSON").length,terms:items.filter(x=>x.kind==="TERM").length,linked:items.filter(x=>x.status==="LINKED").length,suspected:items.filter(x=>x.status==="SUSPECTED").length}};
}

export function decideEntityCandidate(candidate, action, glossary = [], ignoredCandidateIds = [], glossaryEntryId) {
  return applyEntityCandidateDecision(candidate,{candidateId:candidate.id,action,...(glossaryEntryId?{glossaryEntryId}:{}),decidedAt:new Date().toISOString()},glossary,ignoredCandidateIds);
}

export function previewManualCommand(project, structure) {
  if (!project) throw new Error("请先扫描项目");
  return previewCommandStructureImpact(project.documents, createManualCommandTemplate(structure));
}

export function reanalyzeWithManualCommands(project, structures = [], glossary = []) {
  if (!project) throw new Error("请先扫描项目");
  const templates = structures.map(createManualCommandTemplate);
  const extensions = [...new Set(project.documents.map(x => x.id.split(".").pop()?.toLowerCase()).filter(Boolean))];
  const manualPack = {id:"manual-project-commands",family:"scenario",extensions,notes:"User-defined project command structures.",commandTemplates:templates};
  const knowledgeCatalog = {version:1,packs:[...BUILTIN_KNOWLEDGE_CATALOG.packs,manualPack]};
  const analysis = analyzeProject(project.documents,{outputMode:"diagnostic",retainProjectPackages:true,knowledgeCatalog});
  const queues=[];for(const item of project.documents){const pkg=analysis.packages[item.id];if(pkg)queues.push(buildUnknownReviewQueue(item.document.text,pkg.segments,pkg.unknownReview,{projectHash:project.projectHash,actor:"workbench-user",documentId:item.id}));}
  const rawReviewQueue=mergeReviewQueues(...queues);
  const rulesetHash=screeningRulesetHash({manualCommandStructures:structures,glossary});
  const migration=migrateReviewDecisions(project.reviewQueue,rawReviewQueue,project.decisionLog,project.projectHash);
  const reviewQueue=updateReviewQueue(annotateProjectImpact(rawReviewQueue,analysis),migration.log,project.projectHash);
  const runId=screeningRunId(project.projectHash,rulesetHash,"0.22.0");
  const rescanned={...project,analysis,reviewQueue,rulesetHash,screeningRunId:runId,decisionLog:migration.log,decisionMigration:{migrated:migration.migrated,stale:migration.stale},entityCandidates:buildEntityCandidateReport(project.documents,analysis.packages,glossary),lifecycle:deriveProjectLifecycle(reviewQueue,true)};
  return runActiveStructuralAfterScan(rescanned);
}

export function resolveProjectStaleDecision(project, record, action, targetItemId, reason) {
  if (!project?.decisionMigration) throw new Error("当前没有待复核决策");
  const target = targetItemId ? project.reviewQueue.items.find(item => item.id === targetItemId) : undefined;
  const result = resolveStaleDecision(project.decisionLog, project.decisionMigration.stale, record, action, target, reason);
  const reviewQueue = updateReviewQueue(project.reviewQueue, result.log, project.projectHash);
  return {...project,decisionLog:result.log,reviewQueue,decisionMigration:{...project.decisionMigration,stale:result.stale,audit:[...(project.decisionMigration.audit||[]),result.audit]},lifecycle:deriveProjectLifecycle(reviewQueue,true)};
}

export function decideProjectItem(project, itemId, action, reason = "人工审核", evidenceSource = "MANUAL_SINGLE", options = {}) {
  const item = project.reviewQueue.items.find(entry => entry.id === itemId);
  if (!item) throw new Error(`未找到审核项: ${itemId}`);
  const baseDecisionLog=project.decisionLog?.records?project.decisionLog:createDecisionLog(project.projectHash);
  const previousDecision=baseDecisionLog.records.find(record=>record.itemId===itemId) || null;
  const updateEvidence=options.updateEvidence!==false;
  const materializeRule=options.materializeRule??updateEvidence;
  const reviewSnapshot={previousDecision,reviewLearningLength:(project.reviewLearning||[]).length,learningReceiptsLength:(project.learningReceipts||[]).length,capturedAt:new Date().toISOString()};
  if(updateEvidence){reviewSnapshot.commandIntentHistory=project.commandIntentHistory;reviewSnapshot.commandSlotHistory=project.commandSlotHistory;reviewSnapshot.structuralRoleEvidenceLedger=project.structuralRoleEvidenceLedger;}
  const decisionLog = recordReviewDecision(
    baseDecisionLog, item, action, "workbench-user", reason
  );
  const decision=decisionLog.records.at(-1);
  if(!decision)throw new Error("审核决策写入失败");
  let commandIntentHistory = project.commandIntentHistory || createCommandIntentHistory();
  let commandSlotHistory = project.commandSlotHistory || createCommandSlotHistory();
  const intent = item.unknown?.commandIntent;
  if (updateEvidence && intent && (action === "CLASSIFY_UNKNOWN" || action === "PROTECT_UNKNOWN" || action === "KEEP_UNKNOWN")) {
    commandIntentHistory = recordCommandIntentReview(commandIntentHistory, intent.command, intent.primary, action, evidenceSource);
    if(intent.slot){
      const documentIds=[...new Set((item.unknown?.occurrences||[]).map(entry=>entry.documentId).filter(Boolean))];
      const evidenceContext={
        evidenceKey:options.evidenceKey||`${project.projectHash}:${itemId}:${Date.now()}`,
        groupKey:options.evidenceGroupId,projectHash:project.projectHash,documentIds,reviewerId:"workbench-user",contextKey:intent.slot.contextKey,commandFamily:intent.slot.commandFamily,kind:intent.slot.kind,valueShape:intent.slot.valueShape,argumentCount:intent.slot.argumentCount,absoluteIndex:intent.slot.index,quotedIndex:intent.slot.quotedIndex,indexFromEnd:intent.slot.indexFromEnd,leftType:intent.slot.leftType,rightType:intent.slot.rightType
      };
      commandSlotHistory = options.semanticRole
        ? recordExplicitCommandSlotRole(commandSlotHistory,intent.command,intent.slot.key,options.semanticRole,evidenceSource,evidenceContext)
        : recordCommandSlotReview(commandSlotHistory,intent.command,intent.slot.key,intent.primary,action,evidenceSource,evidenceContext);
    }
  }
  const documentIds=[...new Set((item.unknown?.occurrences||[]).map(entry=>entry.documentId).filter(Boolean))];
  const structuralRuntimeState=options.skipStructuralRuntime?{observations:project.structuralObservations||[],clusters:project.structuralClusters||[],meta:project.structuralCacheMeta||{}}:structuralRuntime(project);
  const structuralObservations=structuralRuntimeState.observations;
  const structuralClusters=structuralRuntimeState.clusters;
  let structuralRoleEvidenceLedger=project.structuralRoleEvidenceLedger;
  let structuralBinding=null;
  const structuralRoles=new Set(["SPEAKER","TERM","TEXT","RESOURCE","ENTITY","FLOW_TARGET","DATA"]);
  const occurrence=(item.unknown?.occurrences||[]).find(entry=>entry.documentId&&Number.isInteger(entry.start)&&Number.isInteger(entry.end));
  if(updateEvidence&&options.semanticRole&&structuralRoles.has(options.semanticRole)&&occurrence){
    structuralBinding=bindManualReviewToStructuralCluster(structuralRoleEvidenceLedger,structuralObservations,structuralClusters,{itemId,role:options.semanticRole,projectHash:project.projectHash||"",documentId:occurrence.documentId,start:occurrence.start,end:occurrence.end,reviewerId:"workbench-user",decisionId:decisionLog.records.find(record=>record.itemId===itemId)?.id,createdAt:new Date().toISOString()});
    structuralRoleEvidenceLedger=structuralBinding.ledger;
  }
  const reviewLearning=[...(project.reviewLearning||[]),{id:`learning:${itemId}:${Date.now()}`,itemId,action,semanticRole:options.semanticRole||null,updateEvidence,evidenceSource,reason,command:intent?.command||null,slot:intent?.slot?.key||null,raw:item.unknown?.raw||item.token||"",rawLine:item.unknown?.occurrences?.[0]?.rawLine||"",leftContext:item.unknown?.leftContext||item.unknown?.occurrences?.[0]?.leftContext||"",rightContext:item.unknown?.rightContext||item.unknown?.occurrences?.[0]?.rightContext||"",documentId:documentIds[0]||null,documentIds,structuralClusterId:structuralBinding?.clusterId||null,structuralBindingReason:structuralBinding?.reason||null,createdAt:new Date().toISOString()}].slice(-2000);
  let reviewQueue = updateReviewQueue(project.reviewQueue, decisionLog, project.projectHash);
  if(!options.skipQueueRecalibration){reviewQueue = {...reviewQueue,items:reviewQueue.items.map(entry=>{
    const current=entry.unknown?.commandIntent;
    if(!current||entry.decision)return entry;
    const observations=observationsForCommand(commandIntentHistory,current.command);
    const slotEntries=current.slot?entriesForSlot(commandSlotHistory,current.command,current.slot.key):[];
    if(!observations.length&&!slotEntries.length)return entry;
    const slotObservations=slotEntries.map(slot=>({intent:slot.role==="TEXT"?"TEXT_OUTPUT":slot.role==="RESOURCE"?"RESOURCE_REFERENCE":slot.role==="ENTITY"?"ENTITY_REFERENCE":slot.role==="FLOW_TARGET"?"FLOW_CONTROL":"DATA_ASSIGNMENT",positive:slot.positive,negative:slot.negative,reviewed:true}));
    const recalibrated=inferCommandIntent({commandName:current.command,projectHistory:[...observations,...slotObservations]});
    const summary={command:recalibrated.command,...(current.slot?{slot:current.slot}:{}),primary:recalibrated.primary,confidence:recalibrated.confidence,margin:recalibrated.margin,ambiguous:recalibrated.ambiguous,hypotheses:recalibrated.hypotheses.slice(0,3).map(h=>({intent:h.intent,score:h.score,evidence:h.evidence.map(e=>e.note)}))};
    return {...entry,unknown:{...entry.unknown,commandIntent:summary}};
  })};}
  const affectedDocuments=new Set((item.unknown?.occurrences||[]).map(entry=>entry.documentId).filter(Boolean));
  const learningReceipt={
    id:`learning-receipt:${project.projectHash}:${itemId}:${Date.now()}`,
    receiptId:`receipt-${decision.id}`,decisionId:decision.id,
    itemId,action,reason,evidenceSource,createdAt:new Date().toISOString(),
    command:intent?.command||null,
    contextKey:intent?.slot?.contextKey||null,
    slotKey:intent?.slot?.slotKey||intent?.slot?.kind||null,
    sourceShape:item.unknown?.shape||item.unknown?.normalizedShape||null,
    sourceSamples:[...(item.unknown?.samples||[])].slice(0,5),
    evidenceUpdated:updateEvidence,
    materializedRule:materializeRule,
    affectedDocuments:[...affectedDocuments],
    affectedItems:item.projectImpact?.executableMatches||item.unknown?.count||1,
    reasoning:{positiveEvidence:action==="CLASSIFY_UNKNOWN"?1:0,negativeEvidence:action==="PROTECT_UNKNOWN"?1:0,conflicts:0,autoApplyThreshold:null},
    deltas:{
      reviewEvents:reviewLearning.length-(project.reviewLearning||[]).length,
      structuralObservations:structuralObservations.length-(project.structuralObservations||[]).length,
      structuralClusters:structuralClusters.length-(project.structuralClusters||[]).length
    },
    status:updateEvidence?"RECORDED":"DECISION_ONLY"
  };
  const learningReceipts=[learningReceipt,...(project.learningReceipts||[])].slice(0,200);
  const nextProject={
    ...project, decisionLog, reviewQueue, commandIntentHistory, commandSlotHistory, reviewLearning,structuralObservations,structuralClusters,structuralCacheMeta:structuralRuntimeState.meta,structuralRoleEvidenceLedger,learningReceipts,
    individualReviewSnapshots:{...(project.individualReviewSnapshots||{}),[itemId]:reviewSnapshot},
    lifecycle: deriveProjectLifecycle(reviewQueue, true)
  };
  if(nextProject.decisionLog?.projectHash&&nextProject.decisionLog.projectHash!==project.projectHash)throw new Error("学习事务失败：决策日志与当前项目不一致");
  if(!Array.isArray(nextProject.reviewLearning)||!Array.isArray(nextProject.learningReceipts))throw new Error("学习事务失败：证据账本结构无效");
  return nextProject;
}

function learnedRuleId(itemId){let h=2166136261;for(const ch of itemId){h^=ch.codePointAt(0);h=Math.imul(h,16777619);}return `learned-${(h>>>0).toString(16).padStart(8,"0")}`;}
function annotateProjectImpact(queue,analysis){
  const byShape=new Map(),byRaw=new Map();
  for(const [documentId,pkg] of Object.entries(analysis.packages||{}))for(const item of pkg.unknownReview?.items||[]){
    const shapeBucket=byShape.get(item.normalizedShape)||{matches:0,files:new Set()};shapeBucket.matches++;shapeBucket.files.add(documentId);byShape.set(item.normalizedShape,shapeBucket);
    const rawBucket=byRaw.get(item.raw)||{matches:0,files:new Set()};rawBucket.matches++;rawBucket.files.add(documentId);byRaw.set(item.raw,rawBucket);
  }
  return {...queue,items:queue.items.map(item=>{if(!item.unknown)return item;const bucket=item.kind==="UNKNOWN_CLUSTER"?byShape.get(item.unknown.shape):byRaw.get(item.unknown.raw||"");return {...item,projectImpact:{executableMatches:bucket?.matches||item.unknown.count||1,affectedFiles:bucket?.files?.size||1,localMatches:item.unknown.count||1,scope:item.kind==="UNKNOWN_CLUSTER"?"NORMALIZED_SHAPE":"EXACT_TEXT"}};})};
}
function collectManualAnchorEvidence(project,decisionLog){
  const byId=new Map((project.reviewQueue?.items||[]).map(x=>[x.id,x]));const out=[];
  for(const record of decisionLog.records||[]){if(record.action!=="CLASSIFY_UNKNOWN")continue;const item=byId.get(record.itemId)||(project.reviewHistory||[]).find(x=>x.id===record.itemId);for(const occurrence of item?.unknown?.occurrences||[]){if(Number.isInteger(occurrence.start)&&Number.isInteger(occurrence.end))out.push({documentId:occurrence.documentId,start:occurrence.start,end:occurrence.end,decisionId:record.id,confidence:1});}}
  const unique=new Map(out.map(x=>[`${x.documentId}:${x.start}:${x.end}`,x]));return [...unique.values()];
}
function packageAnalysisMetrics(pkg){const stats=pkg?.stats||{};return {segments:stats.segments||0,translationUnits:stats.translationUnits||0,unknown:stats.labelCounts?.UNKNOWN||0};}
function analyzeProjectAfterLearningIncremental(project,unknownRules,manualAnchorEvidence,schemaOptions){
  const documents=project.documents||[];
  const previous=project.analysis;const previousPackages=previous?.packages||{};
  if(!previous?.mergedProfile||!Object.keys(previousPackages).length)return {...analyzeProject(documents,{outputMode:"diagnostic",retainProjectPackages:true,unknownOverrideRules:unknownRules,manualAnchorEvidence,...schemaOptions}),rescanCount:documents.length};
  const previousRules=project.unknownRules||[];const nextById=new Map(unknownRules.map(rule=>[rule.id,rule]));
  const added=unknownRules.filter(rule=>!previousRules.some(prev=>prev.id===rule.id));
  const removed=previousRules.filter(rule=>!nextById.has(rule.id));
  const affected=new Set();
  for(const rule of added)for(const [documentId,pkg] of Object.entries(previousPackages))for(const item of pkg.unknownReview?.items||[]){if(rule.scope==="EXACT_TEXT"?item.raw===rule.exactText:item.normalizedShape===rule.shape){affected.add(documentId);break;}}
  for(const rule of removed)for(const [documentId,pkg] of Object.entries(previousPackages))if((pkg.appliedUnknownRuleIds||[]).includes(rule.id))affected.add(documentId);
  if(!affected.size)return {...previous,rescanCount:0};
  const options={outputMode:"diagnostic",retainProjectPackages:true,unknownOverrideRules:unknownRules,manualAnchorEvidence,...schemaOptions};
  const packages={...previousPackages};const documentsById=new Map(documents.map(item=>[item.id,item]));
  for(const documentId of affected){const item=documentsById.get(documentId);if(item)packages[documentId]=screenDocument(item.document,options);}
  const files=documents.map(item=>{const pkg=packages[item.id];const metrics=packageAnalysisMetrics(pkg);return {id:item.id,before:metrics,after:metrics,delta:{translationUnits:0,unknown:0},discoveredRules:pkg?.discoveredProfile?.rules?.length||0};});
  const totals=files.reduce((acc,f)=>({files:acc.files+1,segments:acc.segments+f.after.segments,translationUnits:acc.translationUnits+f.after.translationUnits,unknown:acc.unknown+f.after.unknown}),{files:0,segments:0,translationUnits:0,unknown:0});
  return {version:1,files,totals,mergedProfile:previous.mergedProfile,conflicts:previous.conflicts||[],packages,rescanCount:affected.size};
}
function rebuildProjectAfterLearning(project,unknownRules,decisionLog,impactMeta={}){
  const schemaCatalog=catalogForSchemas(project.acceptedSchemas||[]);const manualAnchorEvidence=collectManualAnchorEvidence(project,decisionLog);
  const analysis=analyzeProjectAfterLearningIncremental(project,unknownRules,manualAnchorEvidence,((project.acceptedSchemas||[]).length?{knowledgeCatalog:schemaCatalog.catalog,enabledKnowledgePackIds:[schemaCatalog.pack.id]}:{}));
  const queues=[];for(const documentItem of project.documents){const pkg=analysis.packages[documentItem.id];if(pkg)queues.push(buildUnknownReviewQueue(documentItem.document.text,pkg.segments,pkg.unknownReview,{projectHash:project.projectHash,actor:"workbench-user",documentId:documentItem.id}));}
  const parameterQueue=buildParameterUnknownQueue(project.documents,analysis,project.projectHash);
  const currentQueue=annotateProjectImpact(mergeReviewQueues(...queues,parameterQueue),analysis);
  const currentIds=new Set(currentQueue.items.map(x=>x.id));const decidedIds=new Set(decisionLog.records.map(x=>x.itemId));
  const historyMap=new Map((project.reviewHistory||[]).map(x=>[x.id,x]));
  for(const item of project.reviewQueue?.items||[])if(decidedIds.has(item.id)&&!currentIds.has(item.id))historyMap.set(item.id,{...item,historical:true,status:"RESOLVED_BY_LEARNING",resolvedAt:new Date().toISOString()});
  const historicalItems=[...historyMap.values()].filter(x=>decidedIds.has(x.id)).map(x=>({...x,historical:true,status:"RESOLVED_BY_LEARNING"}));
  const historicalQueue={version:1,items:historicalItems,summary:{high:historicalItems.filter(x=>x.risk==="HIGH").length,medium:historicalItems.filter(x=>x.risk==="MEDIUM").length,low:historicalItems.filter(x=>x.risk==="LOW").length}};
  const reviewQueue=updateReviewQueue(mergeReviewQueues(currentQueue,historicalQueue),decisionLog,project.projectHash);
  const before={unknown:project.analysis?.totals?.unknown??0,translationUnits:project.analysis?.totals?.translationUnits??0,anchors:Object.values(project.analysis?.packages||{}).reduce((n,p)=>n+(p.anchorLearning?.summary?.anchors||0),0)};
  const after={unknown:analysis.totals.unknown,translationUnits:analysis.totals.translationUnits,anchors:Object.values(analysis.packages||{}).reduce((n,p)=>n+(p.anchorLearning?.summary?.anchors||0),0)};
  const learningImpact={...impactMeta,before,after,delta:{unknown:after.unknown-before.unknown,translationUnits:after.translationUnits-before.translationUnits,anchors:after.anchors-before.anchors},rescannedFiles:analysis.rescanCount??project.documents.length,at:new Date().toISOString()};
  return {...project,analysis,reviewQueue,reviewHistory:historicalItems,manualAnchorEvidence,unknownRules,learningImpact,learningHistory:[...(project.learningHistory||[]),learningImpact].slice(-500),entityCandidates:buildEntityCandidateReport(project.documents,analysis.packages,[]),lifecycle:deriveProjectLifecycle(reviewQueue,true)};
}

export function decideProjectItemAndReanalyze(project,itemId,action,reason="主动学习审核",evidenceSource="MANUAL_SINGLE",options={}){
  const materializeRule=options.materializeRule??(options.updateEvidence!==false);
  const item=project.reviewQueue.items.find(entry=>entry.id===itemId);
  if(!item)throw new Error(`未找到审核项: ${itemId}`);
  const decided=decideProjectItem(project,itemId,action,reason,evidenceSource,options);
  let unknownRules=[...(project.unknownRules||[])].filter(x=>x.id!==learnedRuleId(itemId));
  if(materializeRule&&(item.kind==="UNKNOWN_ITEM"||item.kind==="UNKNOWN_CLUSTER")&&item.unknown){
    const mappedAction=action==="CLASSIFY_UNKNOWN"?"TRANSLATE_UI":action==="PROTECT_UNKNOWN"?"PROTECT":"KEEP_UNKNOWN";
    const scope=item.kind==="UNKNOWN_CLUSTER"?"NORMALIZED_SHAPE":"EXACT_TEXT";
    const rule=unknownDecisionToRule(item,mappedAction,scope,"workbench-user",reason,project.projectHash,learnedRuleId(itemId));
    unknownRules=[...unknownRules,rule];
  }
  return rebuildProjectAfterLearning({...decided,individualReviewSnapshots:decided.individualReviewSnapshots},unknownRules,decided.decisionLog,{itemId,action,operation:"DECIDE"});
}

export function decideProjectItemsAndReanalyzeAtomic(project,itemIds,action,reason="批量审核",evidenceSource="MANUAL_BATCH_CONFIRMED",options={}){
  const ids=[...new Set(itemIds)];if(!ids.length)throw new Error("批量审核至少需要一个审核项");
  const items=ids.map(id=>project.reviewQueue.items.find(x=>x.id===id));
  if(items.some(x=>!x))throw new Error("批量审核包含不存在的审核项");
  if(items.some(x=>x.decision))throw new Error("批量审核不允许修改已审核项，请逐项改判以保留可审计回滚链");
  if(items.some(x=>!x.actions?.includes(action)))throw new Error("批量审核包含不支持该动作的审核项");
  if(items.some(x=>x.kind!=="UNKNOWN_ITEM"&&x.kind!=="UNKNOWN_CLUSTER"))throw new Error("批量学习仅支持单项未知和相似项聚类");
  const evidenceGroupId=options.evidenceGroupId||`batch:${project.projectHash}:${Date.now()}`;
  const batchStructuralRuntime=structuralRuntime(project);let decided={...project,structuralObservations:batchStructuralRuntime.observations,structuralClusters:batchStructuralRuntime.clusters,structuralCacheMeta:batchStructuralRuntime.meta};for(const item of items)decided=decideProjectItem(decided,item.id,action,reason,evidenceSource,{...options,evidenceGroupId,skipStructuralRuntime:true,skipQueueRecalibration:true});
  let unknownRules=[...(project.unknownRules||[])].filter(rule=>!ids.some(id=>rule.id===learnedRuleId(id)));
  for(const item of items){const mappedAction=action==="CLASSIFY_UNKNOWN"?"TRANSLATE_UI":action==="PROTECT_UNKNOWN"?"PROTECT":"KEEP_UNKNOWN";const scope=item.kind==="UNKNOWN_CLUSTER"?"NORMALIZED_SHAPE":"EXACT_TEXT";unknownRules.push(unknownDecisionToRule(item,mappedAction,scope,"workbench-user",reason,project.projectHash,learnedRuleId(item.id)));}
  return rebuildProjectAfterLearning(decided,unknownRules,decided.decisionLog,{itemIds:ids,action,operation:"BATCH_DECIDE",batchSize:ids.length});
}

export function undoProjectItemDecision(project,itemId,reason="撤销单项审核"){
  const snapshot=project.individualReviewSnapshots?.[itemId];
  if(!snapshot)throw new Error("该审核项没有可撤销的单项决定快照");
  const records=project.decisionLog.records.filter(record=>record.itemId!==itemId);
  if(snapshot.previousDecision)records.push(snapshot.previousDecision);
  const decisionLog={...project.decisionLog,records};
  const snapshots={...(project.individualReviewSnapshots||{})};delete snapshots[itemId];
  const unknownRules=[...(project.unknownRules||[])].filter(rule=>rule.id!==learnedRuleId(itemId));
  const restored={...project,reviewLearning:(project.reviewLearning||[]).slice(0,snapshot.reviewLearningLength??(project.reviewLearning||[]).length),learningReceipts:(project.learningReceipts||[]).slice(0,snapshot.learningReceiptsLength??(project.learningReceipts||[]).length),reviewHistory:(project.reviewHistory||[]).filter(x=>x.id!==itemId),decisionLog,commandIntentHistory:snapshot.commandIntentHistory??project.commandIntentHistory,commandSlotHistory:snapshot.commandSlotHistory??project.commandSlotHistory,structuralRoleEvidenceLedger:snapshot.structuralRoleEvidenceLedger??project.structuralRoleEvidenceLedger,individualReviewSnapshots:snapshots,reviewAudit:[...(project.reviewAudit||[]),{itemId,action:"UNDO",reason,at:new Date().toISOString()}]};
  return rebuildProjectAfterLearning(restored,unknownRules,decisionLog,{itemId,action:"UNDO",operation:"UNDO"});
}

export function changeProjectItemDecision(project,itemId,action,reason="修改单项审核",evidenceSource="MANUAL_SINGLE",options={}){
  const reverted=project.reviewQueue.items.find(item=>item.id===itemId)?.decision?undoProjectItemDecision(project,itemId,"修改决定前回滚旧决定"):project;
  return decideProjectItemAndReanalyze(reverted,itemId,action,reason,evidenceSource,options);
}


export function applyParameterizedSchema(project, itemId, template) {
  const item = project.reviewQueue.items.find(entry => entry.id === itemId);
  if (!item?.parameterizedTemplate) throw new Error("当前审核项不是参数化语法");
  const schema = {...template, kind:"parameterized", token:item.token};
  const acceptedSchemas=[...(project.acceptedSchemas||[]).filter(x=>x.token!==schema.token),schema];
  const schemaCatalog=catalogForSchemas(acceptedSchemas);
  const analysis = analyzeProject(project.documents, {
    outputMode:"diagnostic", retainProjectPackages:true,
    knowledgeCatalog:schemaCatalog.catalog, enabledKnowledgePackIds:[schemaCatalog.pack.id]
  });
  const queues=[];
  for (const documentItem of project.documents) {
    const pkg=analysis.packages[documentItem.id];
    if (!pkg) continue;
    queues.push(buildUnknownReviewQueue(documentItem.document.text,pkg.segments,pkg.unknownReview,{projectHash:project.projectHash,actor:"workbench-user",documentId:documentItem.id}));
  }
  const parameterQueue=buildParameterUnknownQueue(project.documents,analysis,project.projectHash);
  const rawReviewQueue=mergeReviewQueues(...queues,parameterQueue);
  const reviewQueue=updateReviewQueue(rawReviewQueue,project.decisionLog,project.projectHash);
  const before={translationUnits:project.analysis.totals.translationUnits,unknown:project.analysis.totals.unknown};
  const after={translationUnits:analysis.totals.translationUnits,unknown:analysis.totals.unknown};
  const revision={token:schema.token,kind:"SCHEMA_UPDATED",beforeSchemas:project.acceptedSchemas||[],afterSchemas:acceptedSchemas,before,after,delta:{translationUnits:after.translationUnits-before.translationUnits,unknown:after.unknown-before.unknown},appliedAt:new Date().toISOString()};
  return {...project,analysis,reviewQueue,acceptedSchemas,schemaHistory:[...(project.schemaHistory||[]),revision],lastSchemaApplication:revision,entityCandidates:buildEntityCandidateReport(project.documents,analysis.packages,[]),lifecycle:deriveProjectLifecycle(reviewQueue,true)};
}

export function applyParameterProposal(project, itemId, role="PROTECTED", cardinality="0..1") {
  const item=project.reviewQueue.items.find(entry=>entry.id===itemId);
  const proposal=item?.parameterProposal;
  if(!proposal)throw new Error("当前审核项不是新增参数候选");
  const current=(project.acceptedSchemas||[]).find(schema=>schema.token===proposal.command);
  if(!current)throw new Error(`未找到指令 ${proposal.command} 的已接受语法`);
  const parameter={key:proposal.name,mode:proposal.mode||"named",cardinality,role,presence:0,samples:proposal.samples||[]};
  const schema={...current,parameters:[...current.parameters.filter(x=>!(x.key===parameter.key&&x.mode===parameter.mode)),parameter]};
  const acceptedSchemas=[...(project.acceptedSchemas||[]).filter(x=>x.token!==schema.token),schema];
  const schemaCatalog=catalogForSchemas(acceptedSchemas);
  const analysis=analyzeProject(project.documents,{outputMode:"diagnostic",retainProjectPackages:true,knowledgeCatalog:schemaCatalog.catalog,enabledKnowledgePackIds:[schemaCatalog.pack.id]});
  const queues=[];for(const documentItem of project.documents){const pkg=analysis.packages[documentItem.id];if(pkg)queues.push(buildUnknownReviewQueue(documentItem.document.text,pkg.segments,pkg.unknownReview,{projectHash:project.projectHash,actor:"workbench-user",documentId:documentItem.id}));}
  const parameterQueue=buildParameterUnknownQueue(project.documents,analysis,project.projectHash);
  const rawReviewQueue=mergeReviewQueues(...queues,parameterQueue);
  const reviewQueue=updateReviewQueue(rawReviewQueue,project.decisionLog,project.projectHash);
  const before={translationUnits:project.analysis.totals.translationUnits,unknown:project.analysis.totals.unknown};const after={translationUnits:analysis.totals.translationUnits,unknown:analysis.totals.unknown};
  const revision={token:schema.token,kind:"PARAMETER_ADDED",parameter:proposal.name,role,cardinality,beforeSchemas:project.acceptedSchemas||[],afterSchemas:acceptedSchemas,before,after,delta:{translationUnits:after.translationUnits-before.translationUnits,unknown:after.unknown-before.unknown},appliedAt:new Date().toISOString()};
  return {...project,analysis,reviewQueue,acceptedSchemas,schemaHistory:[...(project.schemaHistory||[]),revision],lastSchemaApplication:revision,entityCandidates:buildEntityCandidateReport(project.documents,analysis.packages,[]),lifecycle:deriveProjectLifecycle(reviewQueue,true)};
}

export function rollbackProjectSchemas(project, historyIndex) {
  const history=project.schemaHistory||[];const revision=history[historyIndex];
  if(!revision?.beforeSchemas)throw new Error("该修订缺少可回滚的语法快照");
  const acceptedSchemas=revision.beforeSchemas;
  const schemaCatalog=catalogForSchemas(acceptedSchemas);
  const options={outputMode:"diagnostic",retainProjectPackages:true,...(schemaCatalog?{knowledgeCatalog:schemaCatalog.catalog,enabledKnowledgePackIds:[schemaCatalog.pack.id]}:{})};
  const analysis=analyzeProject(project.documents,options);const queues=[];
  for(const documentItem of project.documents){const pkg=analysis.packages[documentItem.id];if(pkg)queues.push(buildUnknownReviewQueue(documentItem.document.text,pkg.segments,pkg.unknownReview,{projectHash:project.projectHash,actor:"workbench-user",documentId:documentItem.id}));}
  const parameterQueue=buildParameterUnknownQueue(project.documents,analysis,project.projectHash);const rawReviewQueue=mergeReviewQueues(...queues,parameterQueue);const reviewQueue=updateReviewQueue(rawReviewQueue,project.decisionLog,project.projectHash);
  const before={translationUnits:project.analysis.totals.translationUnits,unknown:project.analysis.totals.unknown};const after={translationUnits:analysis.totals.translationUnits,unknown:analysis.totals.unknown};
  const rollback={token:revision.token,kind:"SCHEMA_ROLLBACK",rolledBackIndex:historyIndex,beforeSchemas:project.acceptedSchemas||[],afterSchemas:acceptedSchemas,before,after,delta:{translationUnits:after.translationUnits-before.translationUnits,unknown:after.unknown-before.unknown},appliedAt:new Date().toISOString()};
  return {...project,analysis,reviewQueue,acceptedSchemas,schemaHistory:[...history,rollback],lastSchemaApplication:rollback,entityCandidates:buildEntityCandidateReport(project.documents,analysis.packages,[]),lifecycle:deriveProjectLifecycle(reviewQueue,true)};
}

export async function rescanProject(previousProject, files) {
  const documents = [];
  for (const file of files) {
    documents.push({
      id: file.webkitRelativePath || file.name,
      document: decodeDocument(new Uint8Array(await file.arrayBuffer()), file.name)
    });
  }
  // Folder rescans and single-file imports are additive. Only an explicit
  // remove action may delete an existing project document.
  const mergedById = new Map((previousProject.documents || []).map(item => [item.id, item]));
  for (const item of documents) mergedById.set(item.id, item);
  const mergedDocuments = [...mergedById.values()];
  const incremental = analyzeProjectIncrementally(previousProject.snapshots || {}, mergedDocuments);
  const next = analyzeDocuments(mergedDocuments, previousProject.acceptedSchemas || []);
  const reviewQueue = updateReviewQueueIncrementally(
    previousProject.reviewQueue,
    next.reviewQueue,
    incremental.affectedTokens
  );
  const rescanned={
    ...next,
    reviewQueue,
    decisionLog: previousProject.decisionLog,
    acceptedSchemas: previousProject.acceptedSchemas || [],
    activeStructuralPolicy: previousProject.activeStructuralPolicy||next.activeStructuralPolicy,
    activeStructuralQueueSnapshots: previousProject.activeStructuralQueueSnapshots||[],
    activeStructuralAutomationSnapshots: previousProject.activeStructuralAutomationSnapshots||[],
    structuralRoleEvidenceLedger: previousProject.structuralRoleEvidenceLedger||next.structuralRoleEvidenceLedger,
    structuralBatchAudit: previousProject.structuralBatchAudit||[],
    incremental,
    lifecycle: deriveProjectLifecycle(reviewQueue, true)
  };
  return runActiveStructuralAfterScan(rescanned);
}

export function serializeProject(project, workspace = {}) {
  const current=validateProjectState(project);
  const persisted={...current,structuralObservations:[],structuralClusters:[],structuralCacheMeta:null};
  return JSON.stringify({snapshotVersion:3,project:persisted,workspace:{translationsByFile:workspace.translationsByFile||{},translationTask:workspace.translationTask||{status:"idle",fileId:"",unitIndex:0,updatedAt:""},translationQueue:workspace.translationQueue||[],translationWorkflow:workspace.translationWorkflow||{mode:"manual",batchScope:"current",outputDirectory:"translated",namePattern:"{name}.translated{ext}"},trialGate:workspace.trialGate||null,automationPolicy:workspace.automationPolicy||null,automationRun:workspace.automationRun||null,taskCheckpoints:workspace.taskCheckpoints||{},taskLeases:workspace.taskLeases||{},knowledgeHistory:workspace.knowledgeHistory||[],activeKnowledge:workspace.activeKnowledge||null,glossary:workspace.glossary||[],manualCommandStructures:workspace.manualCommandStructures||[],ignoredCandidateIds:workspace.ignoredCandidateIds||[]}});
}

export function restoreProjectState(raw) {
  const snapshot=typeof raw==="string"?JSON.parse(raw):raw;
  if(!snapshot||snapshot.snapshotVersion!==3||!snapshot.project)throw new Error("工作区快照版本不匹配，请新建项目");
  return {project:validateProjectState(snapshot.project),workspace:snapshot.workspace||{}};
}


export function createKnowledgeRevision(project, previousPack = null, manualStructures = []) {
  const discovery = discoverProjectTemplates(project.documents);
  const revision = previousPack ? previousPack.revision + 1 : 1;
  const promoted = promoteProjectTemplates(
    discovery,
    previousPack?.id || "project-knowledge",
    revision,
    previousPack?.version || "1.0.0"
  );
  const manualTemplates = manualStructures.map(createManualCommandTemplate);
  const merged = new Map((promoted.commandTemplates || []).map(item => [`${item.kind}:${item.token}`, item]));
  for (const item of manualTemplates) merged.set(`${item.kind}:${item.token}`, item);
  const pack = manualTemplates.length ? versionKnowledgePack({
    id: promoted.id, family: promoted.family, extensions: promoted.extensions,
    notes: promoted.notes, commandTemplates: [...merged.values()]
  }, revision, promoted.sourceSummary, promoted.createdAt) : promoted;
  const verification = verifyVersionedKnowledgePack(pack);
  return {
    pack,
    verification,
    discovery,
    diff: previousPack ? diffKnowledgePacks(previousPack, pack) : null
  };
}

export function rollbackKnowledgeRevision(history, revision) {
  return rollbackKnowledgePack(history, revision);
}


export function validateExportRoundTrip(project,files=[]){const results=[];for(const file of files){const document=project?.documents?.find(item=>item.id===file.id),source=document?.document?.text||"",output=file.restoredText||"",before=buildStructureFingerprint(source),after=buildStructureFingerprint(output),errors=compareFingerprints(before,after);results.push({fileId:file.id,sourceName:file.sourceName,ok:errors.length===0,errors,beforeNodeCount:before.nodes.length,afterNodeCount:after.nodes.length});}return {ok:results.every(item=>item.ok),files:results,checkedAt:new Date().toISOString()};}

export function validateProjectExport(project, translationsByFile = {}) {
  const stale=[];for(const [fileId,records] of Object.entries(translationsByFile||{}))for(const [unitId,raw] of Object.entries(records||{})){const status=raw&&typeof raw==="object"?raw.status:null;if(status==="stale-text"||status==="stale-structure"||status==="orphaned")stale.push(`${fileId}/${unitId}:${status}`);}if(stale.length)throw new Error(`存在 ${stale.length} 个过期或孤立译文，禁止导出`);
  if (!project) throw new Error("当前没有项目");
  const files = [];
  let ok = true; let missing = 0; const missingUnits = [];
  for (const item of project.documents) {
    const pkg = project.analysis.packages[item.id];
    if (!pkg) continue;
    const supplied = translationsByFile[item.id] || {};
    const translations = pkg.translationUnits.map(unit => {
      const raw = supplied[unit.id];
      const translatedText = raw && typeof raw === "object" ? raw.text : raw;
      const hasTranslation = typeof translatedText === "string" && translatedText.trim().length > 0;
      if (!hasTranslation) { missing++; missingUnits.push(`${item.id}/${unit.id}`); }
      const text = hasTranslation ? translatedText : unit.source;
      return { unitId: unit.id, text };
    });
    const validation = applyTranslations(pkg, translations);
    files.push({
      id: item.id,
      sourceName: item.document.sourceName || item.id,
      translationUnits: pkg.translationUnits.length,
      ok: validation.ok,
      errors: validation.errors,
      restoredText: validation.restoredText || "",
      metadata: pkg.metadata
    });
    if (!validation.ok) ok = false;
  }
  const roundTrip=validateExportRoundTrip(project,files);if(!roundTrip.ok)ok=false;for(const check of roundTrip.files){const file=files.find(item=>item.id===check.fileId);if(file&&!check.ok){file.ok=false;file.errors=[...(file.errors||[]),...check.errors.map(error=>`导出后重解析: ${error}`)];}}
  return { ok, files, roundTrip, exportBlockers:[], missing, missingUnits, validatedAt: new Date().toISOString() };
}

export function downloadValidatedFiles(validation) {
  if (!validation?.ok) throw new Error("项目验证未通过，禁止导出");
  const artifacts=[];
  for (const file of validation.files) {
    const content=file.restoredText,blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.sourceName;
    link.click();
    URL.revokeObjectURL(url);
    artifacts.push({fileId:file.id,fileName:file.sourceName,size:new TextEncoder().encode(content).byteLength,sha256:sha256Hex(content)});
  }
  return artifacts;
}

export function buildTranslationExchange(project, translationsByFile = {}) {
  if (!project) throw new Error("当前没有项目");
  const sourceLanguage=project.translationSettings?.sourceLanguage||project.sourceLanguage||"auto";
  const mixedLanguagePolicy=project.translationSettings?.mixedLanguagePolicy||project.mixedLanguagePolicy||"preserve-foreign-quotes";
  return {
    version: 1,
    projectHash: project.projectHash,
    rulesetHash: project.rulesetHash || screeningRulesetHash({manualCommandStructures:project.manualCommandStructures||[],glossary:project.glossary||[]}),
    screeningRunId: project.screeningRunId || null,
    decisionMigration: project.decisionMigration || null,
    exportedAt: new Date().toISOString(),
    files: project.documents.map(item => {
      const pkg = project.analysis.packages[item.id];
      return {
        fileId: item.id,
        sourceName: item.document.sourceName || item.id,
        units: (pkg?.translationUnits || []).map(unit => ({
          unitId: unit.id,
          source: unit.source,
          translation: (()=>{const raw=translationsByFile[item.id]?.[unit.id];return (raw&&typeof raw==="object"?raw.text:raw)||""})(),
          label: unit.label,
          role: unit.role || "",
          leftContext: unit.leftContext,
          rightContext: unit.rightContext,mixedLanguageProfile:mixedLanguageProfile(unit.source||"",sourceLanguage,mixedLanguagePolicy),sourceLanguageValidation:sourceLanguageValidation(unit.source||"",sourceLanguage)
        }))
      };
    })
  };
}

export function importTranslationExchange(project, payload, current = {}) {
  if (!project) throw new Error("当前没有项目");
  const data = typeof payload === "string" ? JSON.parse(payload) : payload;
  if (!data || data.version !== 1) throw new Error("不支持的译文交换文件版本");
  if (data.projectHash !== project.projectHash) throw new Error("译文文件属于其他项目或项目内容已变化");
  const next = structuredClone(current);
  const knownFiles = new Map(project.documents.map(item => [item.id, project.analysis.packages[item.id]]));
  const errors = [];
  let imported = 0;
  for (const file of data.files || []) {
    const pkg = knownFiles.get(file.fileId);
    if (!pkg) { errors.push(`未知文件 ${file.fileId}`); continue; }
    const knownUnits = new Map(pkg.translationUnits.map(unit => [unit.id, unit]));
    const seen = new Set();
    for (const row of file.units || []) {
      if (seen.has(row.unitId)) { errors.push(`重复 unitId ${file.fileId}/${row.unitId}`); continue; }
      seen.add(row.unitId);
      const unit = knownUnits.get(row.unitId);
      if (!unit) { errors.push(`未知 unitId ${file.fileId}/${row.unitId}`); continue; }
      if (row.source !== unit.source) { errors.push(`源文不一致 ${file.fileId}/${row.unitId}`); continue; }
      if (typeof row.translation !== "string") { errors.push(`译文字段无效 ${file.fileId}/${row.unitId}`); continue; }
      if (row.translation.trim()) {
        (next[file.fileId] ||= {})[row.unitId] = row.translation;
        imported++;
      }
    }
  }
  return { translationsByFile: next, imported, errors };
}

export function translationCoverage(project, translationsByFile = {}) {
  let total = 0, completed = 0;
  const files = [];
  for (const item of project?.documents || []) {
    const units = project.analysis.packages[item.id]?.translationUnits || [];
    const done = units.filter(unit => (typeof translationsByFile[item.id]?.[unit.id]==="string"?translationsByFile[item.id]?.[unit.id]?.trim():translationsByFile[item.id]?.[unit.id]?.text?.trim())).length;
    total += units.length; completed += done;
    files.push({ fileId: item.id, total: units.length, completed: done, missing: units.length - done });
  }
  return { total, completed, missing: total - completed, percent: total ? Math.round(completed / total * 100) : 100, files };
}

export function translationTaskSnapshot(project,fileId,units=[],direction={}){
  const document=project?.documents?.find(item=>item.id===fileId),sourceText=document?.document?.text||"",unitPayload=units.map(unit=>({unitId:unit.unitId||unit.id,source:unit.source,start:unit.start??null,end:unit.end??null,label:unit.label||"",role:unit.role||""}));
  const sourceLanguage=direction.sourceLanguage||"auto",targetLanguage=direction.targetLanguage||"zh-Hans";return {projectHash:project?.projectHash||"",sourceTextHash:sha256Hex(sourceText),unitManifestHash:sha256Hex(stableCanonicalJson(unitPayload)),unitCount:unitPayload.length,sourceLanguage,targetLanguage,directionHash:translationDirectionHash(sourceLanguage,targetLanguage)};
}

export function translationUnitSourceHash(unit){return sha256Hex(stableCanonicalJson({unitId:unit?.unitId||unit?.id||"",source:unit?.source||"",start:unit?.start??null,end:unit?.end??null}));}
export function reconcileMixedLanguageOverrides(project,options={}){const sourceLanguage=options.sourceLanguage||"auto",policy=options.policy||"preserve-foreign-quotes",current=project?.mixedLanguageOverrides||{},valid={},stale=[];for(const [fileId,pkg] of Object.entries(project?.analysis?.packages||{}))for(const unit of pkg.translationUnits||[]){const profile=mixedLanguageProfile(unit.source||"",sourceLanguage,policy);for(const span of profile.foreignQuotes){const key=mixedLanguageSpanKey(unit.id,span),record=current[key];if(!record)continue;const textHash=sha256Hex(span.text||"");if(record.textHash!==textHash||record.start!==span.start||record.end!==span.end){stale.push({...record,fileId,reason:"源文本或引文范围已经变化"});continue;}valid[key]=record;}}for(const [key,record] of Object.entries(current))if(!valid[key]&&!stale.some(item=>item.key===key))stale.push({...record,reason:"对应翻译单元或引文已经不存在"});return {project:{...project,mixedLanguageOverrides:valid,mixedLanguageOverrideAudit:[...(stale.length?[{id:`mixed-language-reconcile:${Date.now()}`,status:"STALE_REMOVED",count:stale.length,items:stale.map(item=>({key:item.key,unitId:item.unitId,reason:item.reason})),createdAt:new Date().toISOString()}]:[]),...(project?.mixedLanguageOverrideAudit||[])].slice(0,500)},stale,validCount:Object.keys(valid).length};}
export function mixedLanguageOverrideIntegrity(project,options={}){const result=reconcileMixedLanguageOverrides(project,options);return {ok:result.stale.length===0,stale:result.stale,validCount:result.validCount};}

export function setMixedLanguageSpanOverride(project,unitId,span,decision,actor="local-user"){if(!["PRESERVE","TRANSLATE","REVIEW",null].includes(decision))throw new Error(`无效混合语言处理决定: ${decision}`);const key=mixedLanguageSpanKey(unitId,span),existing=project?.mixedLanguageOverrides||{},at=new Date().toISOString(),next={...existing};if(decision===null)delete next[key];else next[key]={key,unitId,start:span.start,end:span.end,dominantLanguage:span.dominantLanguage,textHash:sha256Hex(span.text||""),decision,actor,updatedAt:at};return {...project,mixedLanguageOverrides:next};}
export function mixedLanguageReviewQueue(project,options={}){const sourceLanguage=options.sourceLanguage||"auto",policy=options.policy||"review-foreign-quotes",rows=[];for(const [fileId,pkg] of Object.entries(project?.analysis?.packages||{}))for(const unit of pkg.translationUnits||[]){const profile=mixedLanguageProfile(unit.source||"",sourceLanguage,policy);for(const span of profile.foreignQuotes){const key=mixedLanguageSpanKey(unit.id,span),override=project?.mixedLanguageOverrides?.[key];if(!override||override.decision==="REVIEW")rows.push({fileId,unitId:unit.id,source:unit.source,span,key,decision:override?.decision||null});}}return {total:rows.length,items:rows.slice(0,options.limit||200),truncated:rows.length>(options.limit||200)};}

export function projectLanguageCoverageReport(project){const recommendation=projectSourceLanguageRecommendation(project),units=[];for(const [fileId,pkg] of Object.entries(project?.analysis?.packages||{}))for(const unit of pkg.translationUnits||[])units.push({fileId,unitId:unit.id,source:unit.source||"",validation:sourceLanguageValidation(unit.source||"",project?.translationLanguagePolicy?.sourceLanguage||"auto")});const mismatched=units.filter(item=>item.validation.profile.mismatch),ambiguous=units.filter(item=>item.validation.profile.ambiguous),undetected=units.filter(item=>!item.validation.profile.detectedLanguage);return {recommendation,totalUnits:units.length,mismatched,ambiguous,undetected,coverage:units.length?(units.length-undetected.length)/units.length:1};}
export function projectLanguagePolicyReadiness(project){const report=projectLanguageCoverageReport(project),blockers=[],warnings=[];if(report.coverage<.95)blockers.push(`源语言可检测覆盖率 ${(report.coverage*100).toFixed(1)}% 低于 95%`);if(report.mismatched.length)warnings.push(`${report.mismatched.length} 个单元与项目源语言不一致`);if(report.ambiguous.length)warnings.push(`${report.ambiguous.length} 个单元主语言不确定`);return {ready:blockers.length===0,blockers,warnings,report};}

export function projectSourceLanguageRecommendation(project){const units=[];for(const pkg of Object.values(project?.analysis?.packages||{}))for(const unit of pkg.translationUnits||[])units.push(unit);return recommendProjectSourceLanguage(units,project?.translationLanguagePolicy?.sourceLanguage||"auto");}
export function applyProjectSourceLanguageRecommendation(project,recommendation,actor="local-user"){const sourceLanguage=recommendation?.recommendation||"auto",previous=project?.translationLanguagePolicy?.sourceLanguage||"auto",at=new Date().toISOString();return {...project,translationLanguagePolicy:{...(project.translationLanguagePolicy||{}),sourceLanguage},languagePolicyAudit:[{id:`language-policy:${Date.now()}`,field:"sourceLanguage",from:previous,to:sourceLanguage,actor,reason:"应用项目级语言检测建议",createdAt:at},...(project.languagePolicyAudit||[])].slice(0,500)};}

const translationDirectionHashCache=new Map();
export function translationDirectionHash(sourceLanguage="auto",targetLanguage="zh-Hans"){if(targetLanguage==="auto"||sourceLanguage===targetLanguage)throw new Error("翻译语言方向无效");const key=`${sourceLanguage}\u0000${targetLanguage}`;const hit=translationDirectionHashCache.get(key);if(hit)return hit;const hash=sha256Hex(stableCanonicalJson({sourceLanguage,targetLanguage}));translationDirectionHashCache.set(key,hash);return hash;}
export function translationRecordMatchesDirection(record,sourceLanguage="auto",targetLanguage="zh-Hans"){return record?.directionHash===translationDirectionHash(sourceLanguage,targetLanguage)&&record?.targetLanguage===targetLanguage;} 

export function normalizeTranslationRecord(value,unit,source="manual",direction={}){const sourceLanguage=direction.sourceLanguage||value?.sourceLanguage||"auto",targetLanguage=direction.targetLanguage||value?.targetLanguage||"zh-Hans";
  if(value&&typeof value==="object"&&"text" in value)return {...value,sourceHash:value.sourceHash||translationUnitSourceHash(unit),unitStructureHash:value.unitStructureHash||translationUnitStructureHash(unit),translationRevision:value.translationRevision||1,source:value.source||source,status:value.status||"draft",sourceLanguage,targetLanguage,directionHash:value.directionHash||translationDirectionHash(sourceLanguage,targetLanguage),updatedAt:value.updatedAt||new Date().toISOString()};
  return {text:typeof value==="string"?value:"",sourceHash:translationUnitSourceHash(unit),unitStructureHash:translationUnitStructureHash(unit),translationRevision:1,source,status:"draft",sourceLanguage,targetLanguage,directionHash:translationDirectionHash(sourceLanguage,targetLanguage),updatedAt:new Date().toISOString()};
}

export function translationUnitStructureHash(unit){return sha256Hex(stableCanonicalJson({unitId:unit?.unitId||unit?.id||"",start:unit?.start??null,end:unit?.end??null,label:unit?.label||"",role:unit?.role||"",leftContext:unit?.leftContext||"",rightContext:unit?.rightContext||""}));}
export function reconcileTranslationRecords(previousProject,nextProject,translationsByFile={}){
  const next={},report={unchanged:0,staleText:0,staleStructure:0,orphaned:0,files:[]},now=new Date().toISOString();
  for(const [fileId,records] of Object.entries(translationsByFile||{})){
    const previousUnits=new Map((previousProject?.analysis?.packages?.[fileId]?.translationUnits||[]).map(unit=>[unit.id,unit])),currentUnits=new Map((nextProject?.analysis?.packages?.[fileId]?.translationUnits||[]).map(unit=>[unit.id,unit])),fileRecords={},counts={unchanged:0,staleText:0,staleStructure:0,orphaned:0};
    for(const [unitId,raw] of Object.entries(records||{})){
      const previousUnit=previousUnits.get(unitId),currentUnit=currentUnits.get(unitId),basis=previousUnit||currentUnit||{id:unitId,source:""},record=normalizeTranslationRecord(raw,basis);
      if(!currentUnit){fileRecords[unitId]={...record,status:"orphaned",staleReason:"翻译单元已从当前项目中消失",orphanedAt:now,updatedAt:now};counts.orphaned++;continue;}
      const currentSourceHash=translationUnitSourceHash(currentUnit),currentStructureHash=translationUnitStructureHash(currentUnit),storedSourceHash=record.sourceHash||translationUnitSourceHash(previousUnit||currentUnit),storedStructureHash=record.unitStructureHash||translationUnitStructureHash(previousUnit||currentUnit);
      if(storedSourceHash!==currentSourceHash){fileRecords[unitId]={...record,sourceHash:currentSourceHash,unitStructureHash:currentStructureHash,status:"stale-text",staleReason:"翻译单元原文已经变化",previousSourceHash:storedSourceHash,translationRevision:(record.translationRevision||1)+1,updatedAt:now};counts.staleText++;}
      else if(storedStructureHash!==currentStructureHash){fileRecords[unitId]={...record,sourceHash:currentSourceHash,unitStructureHash:currentStructureHash,status:"stale-structure",staleReason:"翻译单元结构、范围或上下文已经变化",previousSourceHash:storedSourceHash,previousStructureHash:storedStructureHash,translationRevision:(record.translationRevision||1)+1,updatedAt:now};counts.staleStructure++;}
      else{fileRecords[unitId]={...record,sourceHash:currentSourceHash,unitStructureHash:currentStructureHash,translationRevision:record.translationRevision||1};counts.unchanged++;}
    }
    if(Object.keys(fileRecords).length)next[fileId]=fileRecords;for(const key of Object.keys(counts))report[key]+=counts[key];report.files.push({fileId,...counts});
  }
  return {translationsByFile:next,report};
}

export function translationRecoveryReport(project,translationsByFile={}){const items=[];for(const [fileId,records] of Object.entries(translationsByFile||{})){const units=new Map((project?.analysis?.packages?.[fileId]?.translationUnits||[]).map(unit=>[unit.id,unit]));for(const [unitId,raw] of Object.entries(records||{})){if(!raw||typeof raw!=="object"||!["stale-text","stale-structure","orphaned"].includes(raw.status))continue;const unit=units.get(unitId);items.push({fileId,unitId,status:raw.status,text:raw.text||"",staleReason:raw.staleReason||"",currentSource:unit?.source||null,previousSourceHash:raw.previousSourceHash||null,canRebase:Boolean(unit),translationRevision:raw.translationRevision||1});}}return {version:1,items,summary:{staleText:items.filter(x=>x.status==="stale-text").length,staleStructure:items.filter(x=>x.status==="stale-structure").length,orphaned:items.filter(x=>x.status==="orphaned").length,total:items.length}};}
export function resolveTranslationRecovery(project,translationsByFile,fileId,unitId,action,actor="local-user"){const records=translationsByFile?.[fileId]||{},raw=records[unitId];if(!raw||typeof raw!=="object"||!["stale-text","stale-structure","orphaned"].includes(raw.status))throw new Error("该译文不需要恢复处理");const next={...translationsByFile,[fileId]:{...records}},at=new Date().toISOString();if(action==="DISCARD"){delete next[fileId][unitId];return {translationsByFile:next,audit:{fileId,unitId,action,actor,previousStatus:raw.status,createdAt:at}};}const unit=(project?.analysis?.packages?.[fileId]?.translationUnits||[]).find(item=>item.id===unitId);if(!unit)throw new Error("当前项目中没有可重新绑定的翻译单元");if(action!=="REBASE")throw new Error(`未知译文恢复动作: ${action}`);next[fileId][unitId]={...raw,sourceHash:translationUnitSourceHash(unit),unitStructureHash:translationUnitStructureHash(unit),status:"needs-review",staleReason:null,recoveredFrom:raw.status,recoveredBy:actor,recoveredAt:at,translationRevision:(raw.translationRevision||1)+1,updatedAt:at};return {translationsByFile:next,audit:{fileId,unitId,action,actor,previousStatus:raw.status,nextStatus:"needs-review",createdAt:at}};}

export function invalidateTranslationsForLanguageDirection(project,translationsByFile={},sourceLanguage="auto",targetLanguage="zh-Hans"){const next={},invalidated=[];for(const item of project?.documents||[]){const records={};for(const unit of project.analysis?.packages?.[item.id]?.translationUnits||[]){const raw=translationsByFile[item.id]?.[unit.id];if(!raw)continue;const record=normalizeTranslationRecord(raw,unit,"manual",{sourceLanguage:raw.sourceLanguage||sourceLanguage,targetLanguage:raw.targetLanguage||targetLanguage});if(!translationRecordMatchesDirection(record,sourceLanguage,targetLanguage)&&record.text?.trim()){records[unit.id]={...record,status:"needs-review",previousDirection:{sourceLanguage:record.sourceLanguage,targetLanguage:record.targetLanguage,directionHash:record.directionHash},sourceLanguage,targetLanguage,directionHash:translationDirectionHash(sourceLanguage,targetLanguage),staleReason:"翻译目标语言已经变化",updatedAt:new Date().toISOString()};invalidated.push({fileId:item.id,unitId:unit.id});}else records[unit.id]=record;}if(Object.keys(records).length)next[item.id]=records;}return {translationsByFile:next,invalidated};}

export const TRANSLATION_STATUSES=["draft","machine-translated","needs-review","reviewed","approved","exported","stale-text","stale-structure","orphaned"];
export function ingestMachineTranslationResult(project,translationsByFile={},payload={},options={}){
  const {fileId,unitIds=[],translations=[],providerId="unknown",model=null,requestId=null,batchId=null,usage=null,warnings=[]}=payload;if(!fileId)throw new Error("机器翻译结果缺少 fileId");if(unitIds.length!==translations.length)throw new Error("机器翻译结果数量与单元数量不一致");const pkg=project?.analysis?.packages?.[fileId],units=new Map((pkg?.translationUnits||[]).map(unit=>[unit.id,unit])),next=structuredClone(translationsByFile),accepted=[],errors=[],at=new Date().toISOString();
  for(let index=0;index<unitIds.length;index++){const unitId=unitIds[index],unit=units.get(unitId),text=String(translations[index]??"");if(!unit){errors.push({unitId,reason:"翻译单元不存在"});continue;}if(!text.trim()){errors.push({unitId,reason:"Provider 返回空译文"});continue;}const sourceLanguage=payload.sourceLanguage||options.sourceLanguage||"auto",targetLanguage=payload.targetLanguage||options.targetLanguage||"zh-Hans",mixedLanguagePolicy=payload.mixedLanguagePolicy||options.mixedLanguagePolicy||"preserve-foreign-quotes",mixedLanguageValidation=validateMixedLanguageTranslationWithOverrides(unit.source||"",text,sourceLanguage,mixedLanguagePolicy,unit.id,project?.mixedLanguageOverrides||{}),languageValidation=sourceLanguageValidation(unit.source||"",sourceLanguage),current=normalizeTranslationRecord(next[fileId]?.[unitId],unit,"manual",{sourceLanguage,targetLanguage}),sourceHash=translationUnitSourceHash(unit);if(current.sourceHash&&current.sourceHash!==sourceHash){errors.push({unitId,reason:"原文摘要已经变化"});continue;}const record={...current,text,sourceHash,sourceLanguage,targetLanguage,directionHash:translationDirectionHash(sourceLanguage,targetLanguage),mixedLanguagePolicy,mixedLanguageValidation,sourceLanguageValidation:languageValidation,detectedSourceLanguage:languageValidation.profile.detectedLanguage,source:"machine",status:(mixedLanguageValidation.requiresReview||languageValidation.requiresReview)?"needs-review":"machine-translated",provider:{providerId,model,requestId,batchId,usage,warnings,responseHash:sha256Hex(stableCanonicalJson({unitId,text,providerId,model,requestId,batchId}))},updatedAt:at,history:[...(current.history||[]),{from:current.status,to:"machine-translated",actor:providerId,reason:"Provider translation result",at,sourceHash}]};(next[fileId]||={})[unitId]=record;accepted.push(unitId);}
  return {translationsByFile:next,accepted,errors,audit:{id:`translation-provider:${requestId||Date.now()}`,fileId,providerId,model,requestId,batchId,usage,warnings,acceptedCount:accepted.length,errorCount:errors.length,createdAt:at}};
}

export function commitProviderTranslationResults(project,translationsByFile={},resultBatches=[]){
  const result=applyProviderResultsToProject(project,translationsByFile,resultBatches),existing=project?.translationProviderAudit||[],seen=new Set(existing.map(item=>item.id)),fresh=result.audits.filter(item=>!seen.has(item.id));return {project:{...project,translationProviderAudit:[...fresh,...existing].slice(0,1000)},translationsByFile:result.translationsByFile,audits:fresh,errors:result.errors};
}
export function providerTranslationAuditSummary(project){const audits=project?.translationProviderAudit||[],summary={batches:audits.length,accepted:0,errors:0,inputTokens:0,outputTokens:0,providers:{}};for(const audit of audits){summary.accepted+=audit.acceptedCount||0;summary.errors+=audit.errorCount||0;summary.inputTokens+=audit.usage?.inputTokens||audit.usage?.prompt_tokens||0;summary.outputTokens+=audit.usage?.outputTokens||audit.usage?.completion_tokens||0;const key=`${audit.providerId||"unknown"}:${audit.model||"default"}`;summary.providers[key]=(summary.providers[key]||0)+1;}return summary;}
export function reopenRunnerTranslationConflict(project,attemptId,unitId,actor="local-user",reason="重新检查冲突裁决"){const attempts=project?.translationTaskAudit||[],attempt=attempts.find(item=>item.id===attemptId);if(!attempt)throw new Error(`未找到任务尝试: ${attemptId}`);const conflict=(attempt.conflicts||[]).find(item=>item.unitId===unitId&&item.resolution);if(!conflict)throw new Error(`未找到已解决冲突: ${unitId}`);const at=new Date().toISOString(),reopenId=`translation-conflict-reopen:${attemptId}:${unitId}:${Date.now()}`,nextConflicts=(attempt.conflicts||[]).map(item=>item===conflict?{...item,previousResolution:item.resolution,resolution:null,reopenedBy:actor,reopenedAt:at,reopenReason:reason}:item),audit={id:reopenId,attemptId,taskId:attempt.taskId,unitId,action:"REOPEN",actor,reason,createdAt:at};return {...project,translationTaskAudit:attempts.map(item=>item.id===attemptId?{...item,conflicts:nextConflicts}:item),translationConflictAudit:[audit,...(project.translationConflictAudit||[])].slice(0,2000)};}
export function resolveRunnerTranslationConflictBatch(project,translationsByFile={},targets=[],action,actor="local-user"){
  if(!["KEEP_MANUAL","ACCEPT_MACHINE"].includes(action))throw new Error(`无效批量冲突处理动作: ${action}`);
  let nextProject=project,nextTranslations=translationsByFile;const resolved=[],errors=[];
  for(const target of targets){try{const result=resolveRunnerTranslationConflict(nextProject,nextTranslations,target.attemptId,target.fileId,target.unitId,action,actor);nextProject=result.project;nextTranslations=result.translationsByFile;resolved.push({attemptId:target.attemptId,fileId:target.fileId,unitId:target.unitId,action,auditId:result.audit?.id||null});}catch(error){errors.push({attemptId:target.attemptId,fileId:target.fileId,unitId:target.unitId,error:error instanceof Error?error.message:String(error)});}}
  return {project:nextProject,translationsByFile:nextTranslations,resolved,errors};
}
export function previewRunnerTranslationConflictBatch(project,targets=[],action){if(!["KEEP_MANUAL","ACCEPT_MACHINE"].includes(action))throw new Error(`无效批量冲突处理动作: ${action}`);const unresolved=unresolvedRunnerTranslationConflicts(project),index=new Map(unresolved.map(item=>[`${item.attemptId}:${item.unitId}`,item])),items=[],errors=[];for(const target of targets){const row=index.get(`${target.attemptId}:${target.unitId}`);if(!row){errors.push({...target,error:"冲突不存在、已解决或已经被其他操作处理"});continue;}items.push({attemptId:target.attemptId,fileId:target.fileId,unitId:target.unitId,action,existingHash:sha256Hex(String(row.existing||"")),incomingHash:sha256Hex(String(row.incoming||""))});}const previewToken=sha256Hex(stableCanonicalJson({action,items}));return {action,items,errors,previewToken,requiresReviewReset:action==="ACCEPT_MACHINE"};}
export function commitRunnerTranslationConflictBatch(project,translationsByFile={},preview,actor="local-user"){const fresh=previewRunnerTranslationConflictBatch(project,preview.items||[],preview.action);if(fresh.previewToken!==preview.previewToken)throw new Error("冲突批次已经变化，请重新预览后提交");return resolveRunnerTranslationConflictBatch(project,translationsByFile,preview.items,preview.action,actor);}

export function translationConflictWorkQueue(project,options={}){const {taskId=null,limit=100,action=null}=options,rows=unresolvedRunnerTranslationConflicts(project,taskId).filter(item=>!action||item.suggestedAction===action);return {total:rows.length,items:rows.slice(0,Math.max(1,limit)),truncated:rows.length>limit};}

export function resolvedRunnerTranslationConflicts(project,taskId=null){const rows=[];for(const attempt of project?.translationTaskAudit||[])for(const conflict of attempt.conflicts||[])if(conflict.resolution&&(!taskId||attempt.taskId===taskId))rows.push({...conflict,attemptId:attempt.id,taskId:attempt.taskId});return rows.sort((a,b)=>String(b.resolvedAt||"").localeCompare(String(a.resolvedAt||"")));}
export function translationConflictQualityMetrics(project){const records=project?.translationConflictAudit||[],decisions=records.filter(item=>item.action==="KEEP_MANUAL"||item.action==="ACCEPT_MACHINE"),reopens=records.filter(item=>item.action==="REOPEN"),byActor={},byTask={};for(const item of decisions){const actor=item.actor||"unknown";byActor[actor] ||= {total:0,keepManual:0,acceptMachine:0,reopened:0};byActor[actor].total++;if(item.action==="KEEP_MANUAL")byActor[actor].keepManual++;else byActor[actor].acceptMachine++;const task=item.taskId||"unknown";byTask[task] ||= {total:0,keepManual:0,acceptMachine:0};byTask[task].total++;if(item.action==="KEEP_MANUAL")byTask[task].keepManual++;else byTask[task].acceptMachine++;}for(const reopen of reopens){const linked=decisions.find(item=>item.attemptId===reopen.attemptId&&item.unitId===reopen.unitId);const actor=linked?.actor||"unknown";byActor[actor] ||= {total:0,keepManual:0,acceptMachine:0,reopened:0};byActor[actor].reopened++;}for(const row of Object.values(byActor))row.reopenRate=row.total?row.reopened/row.total:0;const total=decisions.length,providerAccepted=decisions.filter(item=>item.action==="ACCEPT_MACHINE").length,manualKept=total-providerAccepted;return {total,providerAccepted,manualKept,reopened:reopens.length,providerAcceptanceRate:total?providerAccepted/total:0,reopenRate:total?reopens.length/total:0,byActor,byTask};}
export function translationConflictQualityAlerts(project,options={}){const metrics=translationConflictQualityMetrics(project),minimum=options.minimumDecisions||10,maxReopen=options.maxReopenRate??0.1,minProviderAccept=options.minProviderAcceptanceRate??0.2,alerts=[];if(metrics.total>=minimum&&metrics.reopenRate>maxReopen)alerts.push({severity:"warning",code:"HIGH_REOPEN_RATE",message:`冲突重新打开率 ${(metrics.reopenRate*100).toFixed(1)}% 高于 ${(maxReopen*100).toFixed(1)}%`});if(metrics.total>=minimum&&metrics.providerAcceptanceRate<minProviderAccept)alerts.push({severity:"info",code:"LOW_PROVIDER_ACCEPTANCE",message:`Provider 译文采用率 ${(metrics.providerAcceptanceRate*100).toFixed(1)}% 低于 ${(minProviderAccept*100).toFixed(1)}%，建议检查模型、提示词和术语约束`});for(const [actor,row] of Object.entries(metrics.byActor))if(row.total>=minimum&&row.reopenRate>maxReopen)alerts.push({severity:"warning",code:"ACTOR_REOPEN_RATE",actor,message:`${actor} 的裁决重新打开率 ${(row.reopenRate*100).toFixed(1)}%`});return {metrics,alerts};}

export function translationConflictAuditReport(project){const records=project?.translationConflictAudit||[],counts={KEEP_MANUAL:0,ACCEPT_MACHINE:0,REOPEN:0};for(const item of records)if(counts[item.action]!==undefined)counts[item.action]++;return {total:records.length,counts,recent:records.slice(0,100)};}

export function translationConflictSummary(project){const unresolved=unresolvedRunnerTranslationConflicts(project);const byTask={};for(const item of unresolved)byTask[item.taskId]=(byTask[item.taskId]||0)+1;return {total:unresolved.length,byTask,items:unresolved};}
export function exportReadinessReport(project,translationsByFile={},translationQueue=[],precomputed={}){const lifecycle=precomputed.lifecycle??translationLifecycleSummary(project,translationsByFile),queue=precomputed.queue??queueSummary(translationQueue),conflicts=precomputed.conflicts??translationConflictSummary(project),languageReadiness=precomputed.languageReadiness??projectLanguagePolicyReadiness(project),languageOptions={sourceLanguage:project?.translationLanguagePolicy?.sourceLanguage||"auto",policy:project?.translationLanguagePolicy?.mixedLanguagePolicy||"preserve-foreign-quotes"},mixedLanguage=precomputed.mixedLanguage??mixedLanguageReviewQueue(project,{...languageOptions,limit:Number.MAX_SAFE_INTEGER}),mixedIntegrity=precomputed.mixedIntegrity??mixedLanguageOverrideIntegrity(project,languageOptions),blockers=[];if(lifecycle.missing)blockers.push(`${lifecycle.missing} 个单元未翻译`);if(lifecycle.draft)blockers.push(`${lifecycle.draft} 个草稿未审核`);if(lifecycle["machine-translated"])blockers.push(`${lifecycle["machine-translated"]} 个机器译文未审核`);if(lifecycle["needs-review"])blockers.push(`${lifecycle["needs-review"]} 个译文待复核`);if(lifecycle.reviewed)blockers.push(`${lifecycle.reviewed} 个译文已审核但未批准`);if(lifecycle["stale-text"])blockers.push(`${lifecycle["stale-text"]} 个译文因原文变化而过期`);if(lifecycle["stale-structure"])blockers.push(`${lifecycle["stale-structure"]} 个译文因结构变化而过期`);if(lifecycle.orphaned)blockers.push(`${lifecycle.orphaned} 个孤立译文需要处理`);if(queue.stale)blockers.push(`${queue.stale} 个过期任务`);if(queue.running||queue.pending)blockers.push(`${queue.running+queue.pending} 个任务尚未结束`);if(conflicts.total)blockers.push(`${conflicts.total} 个人工/Provider 译文冲突尚未处理`);if(mixedLanguage.total)blockers.push(`${mixedLanguage.total} 个混合语言引用尚未完成裁决`);if(!mixedIntegrity.ok)blockers.push(`${mixedIntegrity.stale.length} 个混合语言裁决因源文本变化而失效`);blockers.push(...languageReadiness.blockers);return {ready:blockers.length===0,lifecycle,queue,conflicts,mixedLanguage,mixedIntegrity,languageReadiness,blockers,approvedOrExported:lifecycle.approved+lifecycle.exported,total:lifecycle.total};}
export function buildExportAcceptanceReport(project,translationsByFile={},translationQueue=[],options={}){
  const readiness=exportReadinessReport(project,translationsByFile,translationQueue),provider=providerTranslationAuditSummary(project),files=[];for(const item of project?.documents||[]){const units=project.analysis?.packages?.[item.id]?.translationUnits||[],counts={total:units.length,missing:0,draft:0,"machine-translated":0,"needs-review":0,reviewed:0,approved:0,exported:0};for(const unit of units){const value=translationsByFile[item.id]?.[unit.id];if(!value||(typeof value==="string"?!value.trim():!value.text?.trim()))counts.missing++;else {const status=normalizeTranslationRecord(value,unit).status;if(counts[status]!==undefined)counts[status]++;}}files.push({fileId:item.id,sourceName:item.document?.sourceName||item.id,counts,ready:counts.missing===0&&counts.draft===0&&counts["machine-translated"]===0&&counts["needs-review"]===0&&counts.reviewed===0});}
  const payload={schema:"stwb.export-acceptance.v1",projectId:project?.id||null,projectHash:project?.projectHash||null,generatedAt:new Date().toISOString(),ready:readiness.ready,blockers:readiness.blockers,lifecycle:readiness.lifecycle,queue:readiness.queue,provider,files,policy:{approvedOnly:true,requireNoActiveTasks:true,requireNoStaleTasks:true},actor:options.actor||"local-user"};return {...payload,reportHash:sha256Hex(stableCanonicalJson(payload))};
}
export function prepareProjectExport(project,translationsByFile={},translationQueue=[],exportArtifacts=[],bundle=null,actor="local-user"){
  const report=buildExportAcceptanceReport(project,translationsByFile,translationQueue,{actor});if(!report.ready)throw new Error(`项目尚未达到导出条件：${report.blockers.join("；")}`);const expectedFiles=new Set((project?.documents||[]).filter(item=>project.analysis?.packages?.[item.id]).map(item=>item.id)),artifactFiles=new Set(exportArtifacts.map(item=>item.fileId));for(const fileId of expectedFiles)if(!artifactFiles.has(fileId))throw new Error(`导出产物缺少项目文件: ${fileId}`);for(const artifact of exportArtifacts)if(!artifact.fileName||!Number.isFinite(artifact.size)||artifact.size<0||!/^[0-9a-f]{64}$/i.test(artifact.sha256||""))throw new Error(`导出产物元数据无效: ${artifact.fileName||artifact.fileId||"unknown"}`);if(!bundle?.fileName||!Number.isFinite(bundle.size)||bundle.size<=0)throw new Error("导出 ZIP 元数据无效");const createdAt=new Date().toISOString(),receipt={id:`translation-export:${Date.now()}`,status:"PREPARED",reportHash:report.reportHash,projectHash:project?.projectHash||null,actor,artifacts:exportArtifacts.map(item=>({fileId:item.fileId||null,fileName:item.fileName||item.name||null,size:item.size??null,sha256:item.sha256||null})),bundle:{fileName:bundle.fileName,size:bundle.size,entryCount:bundle.entryCount||exportArtifacts.length},exportedUnits:[],createdAt};return {project:{...project,translationExportAudit:[receipt,...(project.translationExportAudit||[])].slice(0,500)},translationsByFile,report,receipt};
}
export function commitPreparedProjectExport(project,translationsByFile={},receiptId,actor="local-user"){
  const audits=project?.translationExportAudit||[],receipt=audits.find(item=>item.id===receiptId);if(!receipt)throw new Error("找不到待确认的导出回执");if(receipt.status!=="PREPARED")throw new Error(`导出回执状态不是 PREPARED: ${receipt.status}`);if(receipt.projectHash&&project?.projectHash&&receipt.projectHash!==project.projectHash)throw new Error("项目版本已变化，不能确认旧导出");const marked=markApprovedTranslationsExported(project,translationsByFile,actor),committedAt=new Date().toISOString(),nextAudits=audits.map(item=>item.id===receiptId?{...item,status:"COMMITTED",exportedUnits:marked.changed,committedBy:actor,committedAt}:item);return {project:{...project,translationExportAudit:nextAudits},translationsByFile:marked.translationsByFile,receipt:nextAudits.find(item=>item.id===receiptId)};
}
export function abortPreparedProjectExport(project,receiptId,actor="local-user",reason="用户未确认 ZIP 下载"){
  const at=new Date().toISOString(),audits=(project?.translationExportAudit||[]).map(item=>item.id===receiptId&&item.status==="PREPARED"?{...item,status:"ABORTED",abortedBy:actor,abortedAt:at,abortReason:reason}:item);return {...project,translationExportAudit:audits};
}

export function finalizeProjectExport(project,translationsByFile={},translationQueue=[],exportArtifacts=[],actor="local-user"){
  const report=buildExportAcceptanceReport(project,translationsByFile,translationQueue,{actor});if(!report.ready)throw new Error(`项目尚未达到导出条件：${report.blockers.join("；")}`);const expectedFiles=new Set((project?.documents||[]).filter(item=>project.analysis?.packages?.[item.id]).map(item=>item.id)),artifactFiles=new Set(exportArtifacts.map(item=>item.fileId));for(const fileId of expectedFiles)if(!artifactFiles.has(fileId))throw new Error(`导出产物缺少项目文件: ${fileId}`);for(const artifact of exportArtifacts)if(!artifact.fileName||!Number.isFinite(artifact.size)||artifact.size<0||!/^[0-9a-f]{64}$/i.test(artifact.sha256||""))throw new Error(`导出产物元数据无效: ${artifact.fileName||artifact.fileId||"unknown"}`);const marked=markApprovedTranslationsExported(project,translationsByFile,actor),createdAt=new Date().toISOString(),receipt={id:`translation-export:${Date.now()}`,reportHash:report.reportHash,projectHash:project?.projectHash||null,actor,artifacts:exportArtifacts.map(item=>({fileId:item.fileId||null,fileName:item.fileName||item.name||null,size:item.size??null,sha256:item.sha256||null})),exportedUnits:marked.changed,createdAt};return {project:{...project,translationExportAudit:[receipt,...(project.translationExportAudit||[])].slice(0,500)},translationsByFile:marked.translationsByFile,report,receipt};
}

export function markApprovedTranslationsExported(project,translationsByFile={},actor="local-user"){const next=structuredClone(translationsByFile),changed=[];for(const item of project?.documents||[])for(const unit of project.analysis?.packages?.[item.id]?.translationUnits||[]){const current=next[item.id]?.[unit.id];if(normalizeTranslationRecord(current,unit).status==="approved"){(next[item.id]||={})[unit.id]=transitionTranslationRecord(current,unit,"exported",actor,"正式导出完成");changed.push({fileId:item.id,unitId:unit.id});}}return {translationsByFile:next,changed};}

export function applyProviderResultsToProject(project,translationsByFile={},resultBatches=[]){let current=translationsByFile;const audits=[],errors=[];for(const payload of resultBatches){try{const result=ingestMachineTranslationResult(project,current,payload);current=result.translationsByFile;audits.push(result.audit);errors.push(...result.errors.map(error=>({...error,fileId:payload.fileId,requestId:payload.requestId})));}catch(error){errors.push({fileId:payload.fileId,requestId:payload.requestId,reason:error.message});}}return {translationsByFile:current,audits,errors};}

export function transitionTranslationRecord(value,unit,nextStatus,actor="local-user",reason=""){const record=normalizeTranslationRecord(value,unit);if(!TRANSLATION_STATUSES.includes(nextStatus))throw new Error(`无效译文状态: ${nextStatus}`);const allowed={draft:["machine-translated","reviewed","needs-review"],"machine-translated":["reviewed","needs-review","draft"],"needs-review":["reviewed","draft"],reviewed:["approved","draft","needs-review"],approved:["exported","draft","needs-review"],exported:["draft","needs-review"]};if(record.status!==nextStatus&&!allowed[record.status]?.includes(nextStatus))throw new Error(`无效译文状态转换: ${record.status} -> ${nextStatus}`);if(["reviewed","approved","exported"].includes(nextStatus)&&!record.text?.trim())throw new Error("空译文不能审核、批准或导出");const at=new Date().toISOString(),history=[...(record.history||[]),{from:record.status,to:nextStatus,actor,reason,at,sourceHash:translationUnitSourceHash(unit)}];return {...record,status:nextStatus,sourceHash:translationUnitSourceHash(unit),history,updatedAt:at,...(["draft","machine-translated","needs-review"].includes(nextStatus)?{reviewedBy:null,reviewedAt:null,approvedBy:null,approvedAt:null,exportedAt:null}:{}),...(nextStatus==="reviewed"?{reviewedBy:actor,reviewedAt:at}:{}),...(nextStatus==="approved"?{approvedBy:actor,approvedAt:at}:{}),...(nextStatus==="exported"?{exportedAt:at}:{})};}
export function translationLifecycleSummary(project,translationsByFile={}){const summary={total:0,draft:0,"machine-translated":0,"needs-review":0,reviewed:0,approved:0,exported:0,missing:0,"stale-text":0,"stale-structure":0,orphaned:0};for(const item of project?.documents||[])for(const unit of project.analysis?.packages?.[item.id]?.translationUnits||[]){summary.total++;const value=translationsByFile[item.id]?.[unit.id];if(!value||(typeof value==="string"?!value.trim():!value.text?.trim()))summary.missing++;else {const status=normalizeTranslationRecord(value,unit).status;if(summary[status]!==undefined)summary[status]++;}}return summary;}
export function buildApprovedTranslationMemory(project,translationsByFile={},options={}){const limit=Math.max(1,Math.min(50,options.limit||12)),speaker=options.speaker||"",role=options.role||"",items=[];for(const [fileId,pkg] of Object.entries(project?.analysis?.packages||{})){for(const unit of pkg.translationUnits||[]){const raw=translationsByFile?.[fileId]?.[unit.id];if(!raw||typeof raw!=="object"||raw.status!=="approved"||!raw.text?.trim())continue;const unitSpeaker=unit.speaker||unit.entity||"";let score=0;if(speaker&&unitSpeaker===speaker)score+=50;if(role&&(unit.role||unit.label)===role)score+=20;if(raw.qualityReview?.riskScore===0)score+=10;score+=Math.min(10,raw.translationRevision||1);items.push({fileId,unitId:unit.id,source:unit.source||"",translation:raw.text,role:unit.role||unit.label||"",speaker:unitSpeaker,score,approvedAt:raw.updatedAt||""});}}items.sort((a,b)=>b.score-a.score||String(b.approvedAt).localeCompare(String(a.approvedAt)));return {version:1,items:items.slice(0,limit),total:items.length,filters:{speaker,role}};}
export function buildTranslationStyleContext(project,translationsByFile={},unit,options={}){const memory=buildApprovedTranslationMemory(project,translationsByFile,{limit:options.limit||8,speaker:unit?.speaker||unit?.entity||"",role:unit?.role||unit?.label||""});return {projectStyle:project?.translationStyleGuide||{},approvedExamples:memory.items.map(item=>({source:item.source,translation:item.translation,role:item.role,speaker:item.speaker})),exampleCount:memory.items.length};}

export function translationQualityReviewQueue(project,translationsByFile={}){const items=[];for(const [fileId,records] of Object.entries(translationsByFile||{})){const units=new Map((project?.analysis?.packages?.[fileId]?.translationUnits||[]).map(unit=>[unit.id,unit]));for(const [unitId,raw] of Object.entries(records||{})){if(!raw||typeof raw!=="object"||raw.status!=="needs-review"||!raw.qualityReview)continue;const unit=units.get(unitId);items.push({fileId,unitId,source:unit?.source||"",translation:raw.text||"",role:unit?.role||unit?.label||"",tier:raw.qualityReview.tier,riskScore:raw.qualityReview.riskScore,conflict:Boolean(raw.qualityReview.conflict),reasons:raw.qualityReview.review?.reasons||[],reviewId:raw.qualityReview.id,updatedAt:raw.updatedAt||""});}}return {version:1,items:items.sort((a,b)=>b.riskScore-a.riskScore||String(b.updatedAt).localeCompare(String(a.updatedAt))),summary:{fastConfirm:items.filter(x=>x.tier==="FAST_CONFIRM").length,manual:items.filter(x=>x.tier==="MANUAL").length,conflicts:items.filter(x=>x.conflict).length,total:items.length}};}
export function previewTranslationQualityFastBatch(project,translationsByFile={}){const queue=translationQualityReviewQueue(project,translationsByFile),items=queue.items.filter(item=>item.tier==="FAST_CONFIRM"&&!item.conflict&&item.riskScore<=29);const payload=items.map(item=>`${item.fileId}:${item.unitId}:${item.reviewId}:${item.riskScore}`).sort().join("|");let hash=2166136261;for(let i=0;i<payload.length;i++){hash^=payload.charCodeAt(i);hash=Math.imul(hash,16777619);}return {version:1,allowed:items.length>0,reason:items.length?"等待人工合并确认低风险审校结果":"没有可合并确认的 FAST_CONFIRM 译文",planToken:`translation-quality-fast-${(hash>>>0).toString(16).padStart(8,"0")}`,items,itemCount:items.length,maxRisk:items.reduce((max,item)=>Math.max(max,item.riskScore),0)};}
export function confirmTranslationQualityFastBatch(project,translationsByFile,expectedPlanToken,actor="local-user"){
 const preview=previewTranslationQualityFastBatch(project,translationsByFile);if(!preview.allowed)throw new Error(preview.reason);if(preview.planToken!==expectedPlanToken)throw new Error("质量快速确认批次已变化，请重新预览");let nextProject=project,nextTranslations=translationsByFile;const childAuditIds=[];for(const item of preview.items){const result=resolveTranslationQualityReview(nextProject,nextTranslations,item.fileId,item.unitId,"APPROVE",actor,"人工合并确认低风险双模型审校结果");nextProject=result.project;nextTranslations=result.translationsByFile;childAuditIds.push(result.audit.id);}const at=new Date().toISOString(),audit={id:`translation-quality-fast-batch:${Date.now()}`,action:"FAST_BATCH_APPROVE",planToken:preview.planToken,itemCount:preview.itemCount,maxRisk:preview.maxRisk,items:preview.items.map(item=>({fileId:item.fileId,unitId:item.unitId,reviewId:item.reviewId,riskScore:item.riskScore})),childAuditIds,actor,createdAt:at};return {project:{...nextProject,translationQualityAudit:[audit,...(nextProject.translationQualityAudit||[])].slice(0,2000)},translationsByFile:nextTranslations,audit};}

export function resolveTranslationQualityReview(project,translationsByFile,fileId,unitId,action,actor="local-user",reason="人工质量复核"){
 const unit=project?.analysis?.packages?.[fileId]?.translationUnits?.find(item=>item.id===unitId);if(!unit)throw new Error(`翻译单元不存在: ${fileId}/${unitId}`);const current=normalizeTranslationRecord(translationsByFile?.[fileId]?.[unitId],unit);if(current.status!=="needs-review"||!current.qualityReview)throw new Error("该译文不在质量复核队列中");const at=new Date().toISOString();let nextRecord;if(action==="APPROVE"){const reviewed=transitionTranslationRecord(current,unit,"reviewed",actor,reason);nextRecord=transitionTranslationRecord(reviewed,unit,"approved",actor,reason);}else if(action==="REJECT")nextRecord={...current,status:"draft",qualityReviewResolution:{action,actor,reason,createdAt:at},updatedAt:at};else throw new Error(`未知质量复核动作: ${action}`);const audit={id:`translation-quality-resolution:${fileId}:${unitId}:${Date.now()}`,qualityReviewId:current.qualityReview.id,fileId,unitId,action,actor,reason,previousTier:current.qualityReview.tier,riskScore:current.qualityReview.riskScore,createdAt:at};return {project:{...project,translationQualityAudit:[audit,...(project.translationQualityAudit||[])].slice(0,2000)},translationsByFile:{...translationsByFile,[fileId]:{...(translationsByFile[fileId]||{}),[unitId]:nextRecord}},audit};}

export function applyTranslationQualityDecision(project,translationsByFile,fileId,unitId,decision,actor="translation-quality-review"){
  const unit=project?.analysis?.packages?.[fileId]?.translationUnits?.find(item=>item.id===unitId);if(!unit)throw new Error(`翻译单元不存在: ${fileId}/${unitId}`);const current=normalizeTranslationRecord(translationsByFile?.[fileId]?.[unitId],unit);if(!current.text.trim())throw new Error("空译文不能审校");const at=new Date().toISOString(),reviewAudit={id:`translation-quality:${fileId}:${unitId}:${Date.now()}`,fileId,unitId,tier:decision.tier,riskScore:decision.risk.score,conflict:decision.conflict,review:decision.review,route:decision.route||null,actor,createdAt:at};let nextRecord={...current,qualityReview:reviewAudit,updatedAt:at};if(decision.tier==="AUTO_APPROVE"){const reviewed=transitionTranslationRecord(nextRecord,unit,"reviewed",actor,"双模型独立审校通过");nextRecord=transitionTranslationRecord(reviewed,unit,"approved",actor,"自动批准策略通过");}else nextRecord={...nextRecord,status:"needs-review",reviewedBy:null,approvedBy:null};return {project:{...project,translationQualityAudit:[reviewAudit,...(project.translationQualityAudit||[])].slice(0,2000)},translationsByFile:{...translationsByFile,[fileId]:{...(translationsByFile[fileId]||{}),[unitId]:nextRecord}},audit:reviewAudit};}

export function approveTranslationBatch(project,translationsByFile={},targets=[],actor="local-user"){const next=structuredClone(translationsByFile),errors=[];for(const target of targets){const unit=project.analysis?.packages?.[target.fileId]?.translationUnits?.find(item=>item.id===target.unitId);if(!unit){errors.push({...target,reason:"翻译单元不存在"});continue;}try{const current=next[target.fileId]?.[target.unitId],reviewed=normalizeTranslationRecord(current,unit).status==="reviewed"?current:transitionTranslationRecord(current,unit,"reviewed",actor,"批量审核");(next[target.fileId]||={})[target.unitId]=transitionTranslationRecord(reviewed,unit,"approved",actor,"批量批准");}catch(error){errors.push({...target,reason:error.message});}}return {translationsByFile:next,approved:targets.length-errors.length,errors};}

export function migrateTranslationsForProject(project,translationsByFile={}){
  const next={},report={kept:0,needsReview:0,orphaned:0};
  for(const item of project?.documents||[]){const units=project.analysis?.packages?.[item.id]?.translationUnits||[],current=new Map(units.map(unit=>[unit.id,unit])),source=translationsByFile[item.id]||{};for(const [unitId,value] of Object.entries(source)){const unit=current.get(unitId);if(!unit){report.orphaned++;continue;}const record=normalizeTranslationRecord(value,unit),hash=translationUnitSourceHash(unit);if(record.sourceHash!==hash){record.status="needs-review";record.previousSourceHash=record.sourceHash;record.sourceHash=hash;record.staleReason="原文或文本范围已经变化";report.needsReview++;}else report.kept++;(next[item.id]||={})[unitId]=record;}}
  return {translationsByFile:next,report};
}

export function rebuildStaleTranslationTasks(project,queue=[],translationsByFile={},options={}){
  const active=queue.filter(task=>!task.stale),rebuilt=buildTranslationTaskQueue(project,translationsByFile,options),activeIds=new Set(active.flatMap(task=>task.units?.map(unit=>unit.unitId)||[])),fresh=rebuilt.map(task=>({...task,units:task.units.filter(unit=>!activeIds.has(unit.unitId))})).filter(task=>task.units.length>0);return [...active,...fresh];
}

export function validateTranslationTaskSnapshot(project,task){
  if(!project||!task)return {valid:false,reason:"缺少项目或任务"};const pkg=project.analysis?.packages?.[task.fileId],currentUnits=pkg?.translationUnits||[],byId=new Map(currentUnits.map(unit=>[unit.id,unit])),resolved=(task.units||[]).map(unit=>byId.get(unit.unitId)).filter(Boolean);if(resolved.length!==(task.units||[]).length)return {valid:false,reason:"翻译单元集合已变化",missing:(task.units||[]).filter(unit=>!byId.has(unit.unitId)).map(unit=>unit.unitId)};
  const current=translationTaskSnapshot(project,task.fileId,resolved);if(task.sourceTextHash&&task.sourceTextHash!==current.sourceTextHash)return {valid:false,reason:"原文已经变化",current};if(task.unitManifestHash&&task.unitManifestHash!==current.unitManifestHash)return {valid:false,reason:"翻译单元内容或范围已经变化",current};if(task.projectHash&&project.projectHash&&task.projectHash!==project.projectHash)return {valid:false,reason:"项目版本已经变化",current};return {valid:true,reason:"",current};
}

export function translationRequestIdempotencyKey(projectHash,fileId,unit){return sha256Hex(stableCanonicalJson({projectHash:projectHash||"",fileId,unitId:unit?.id||unit?.unitId||"",sourceHash:translationUnitSourceHash(unit)}));}
export function createTranslationCheckpoint(project,targets=[],taskId=`translation-task:${Date.now()}`){const entries=targets.map((target,index)=>({index,fileId:target.fileId,unitId:target.unit.id,sourceHash:translationUnitSourceHash(target.unit),idempotencyKey:translationRequestIdempotencyKey(project?.projectHash,target.fileId,target.unit),status:"pending",committedAt:null,error:null}));return {version:1,taskId,projectHash:project?.projectHash||"",targetCount:entries.length,nextIndex:0,completed:0,failed:0,status:"running",entries,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};}
export function advanceTranslationCheckpoint(checkpoint,index,result={}){if(!checkpoint||checkpoint.version!==1)throw new Error("翻译检查点无效");const entry=checkpoint.entries?.[index];if(!entry)throw new Error(`翻译检查点索引不存在: ${index}`);if(entry.status==="committed")return checkpoint;const status=result.committed?"committed":"failed",entries=checkpoint.entries.map((item,at)=>at===index?{...item,status,committedAt:result.committed?new Date().toISOString():null,error:result.committed?null:String(result.error||"翻译失败"),responseHash:result.responseHash||null}:item),completed=entries.filter(item=>item.status==="committed").length,failed=entries.filter(item=>item.status==="failed").length,nextIndex=entries.findIndex(item=>item.status==="pending");return {...checkpoint,entries,completed,failed,nextIndex:nextIndex<0?entries.length:nextIndex,status:nextIndex<0?(failed?"degraded":"completed"):"running",updatedAt:new Date().toISOString()};}
export function resumeTranslationCheckpoint(project,checkpoint,translationsByFile={}){if(!checkpoint||checkpoint.projectHash!==project?.projectHash)throw new Error("翻译检查点不属于当前项目");const units=new Map();for(const [fileId,pkg] of Object.entries(project?.analysis?.packages||{}))for(const unit of pkg.translationUnits||[])units.set(`${fileId}:${unit.id}`,unit);const stale=[],pending=[];for(const entry of checkpoint.entries||[]){const unit=units.get(`${entry.fileId}:${entry.unitId}`);if(!unit||translationUnitSourceHash(unit)!==entry.sourceHash){stale.push(entry);continue;}const record=translationsByFile?.[entry.fileId]?.[entry.unitId];if(entry.status!=="committed"&&!normalizeTranslationRecord(record,unit).text.trim())pending.push({...entry,unit});}return {valid:stale.length===0,stale,pending,nextIndex:pending[0]?.index??checkpoint.entries.length,completed:checkpoint.entries.length-pending.length-stale.length};}

export function buildTranslationResumeTargets(project,checkpoint,translationsByFile={}){const state=resumeTranslationCheckpoint(project,checkpoint,translationsByFile);if(!state.valid)throw new Error(`翻译任务源文已变化，${state.stale.length} 个单元不能恢复`);return {taskId:checkpoint.taskId,targets:state.pending.map(entry=>({fileId:entry.fileId,unit:entry.unit,checkpointIndex:entry.index})),completed:state.completed,nextIndex:state.nextIndex};}

export function buildTranslationTaskQueue(project, translationsByFile = {}, options = {}) {
  if (!project) throw new Error("当前没有项目");
  const maxUnits = Math.max(1, Number(options.maxUnits || 50));
  const sourceLanguage=options.sourceLanguage||"auto",targetLanguage=options.targetLanguage||"zh-Hans",mixedLanguagePolicy=options.mixedLanguagePolicy||"preserve-foreign-quotes";
  if(targetLanguage==="auto"||sourceLanguage===targetLanguage)throw new Error("翻译语言方向无效");
  const queue = [];
  for (const item of project.documents) {
    const pkg = project.analysis.packages[item.id];
    const pending = (pkg?.translationUnits || []).filter(unit => !(typeof translationsByFile[item.id]?.[unit.id]==="string"?translationsByFile[item.id]?.[unit.id]?.trim():translationsByFile[item.id]?.[unit.id]?.text?.trim()));
    for (let offset = 0; offset < pending.length; offset += maxUnits) {
      const units = pending.slice(offset, offset + maxUnits),snapshot=translationTaskSnapshot(project,item.id,units,{sourceLanguage,targetLanguage});
      queue.push({
        id: `${item.id}:${offset}-${offset + units.length - 1}`,
        fileId: item.id,
        sourceName: item.document.sourceName || item.id,
        status: "pending",
        attempts: 0,
        sourceLanguage,targetLanguage,directionHash:snapshot.directionHash,mixedLanguagePolicy,
        projectHash:snapshot.projectHash,
        sourceTextHash:snapshot.sourceTextHash,
        unitManifestHash:snapshot.unitManifestHash,
        unitCount:snapshot.unitCount,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        units: units.map(unit => ({
          unitId: unit.id,
          source: unit.source,
          label: unit.label,
          role: unit.role || "",
          leftContext: unit.leftContext,
          rightContext: unit.rightContext,mixedLanguageProfile:mixedLanguageProfile(unit.source||"",sourceLanguage,mixedLanguagePolicy),sourceLanguageValidation:sourceLanguageValidation(unit.source||"",sourceLanguage)
        }))
      });
    }
  }
  return queue;
}

export function translationTaskAuditSummary(project,queue=[]){const audits=project?.translationTaskAudit||[],counts={running:0,succeeded:0,failed:0,interrupted:0,cancelled:0};for(const item of audits){const key=String(item.status||"").toLowerCase();if(key in counts)counts[key]++;}const retryable=queue.filter(task=>task.status==="paused"&&task.nextRetryAt).length,overdue=queue.filter(task=>task.status==="paused"&&task.nextRetryAt&&Date.parse(task.nextRetryAt)<=Date.now()).length;return {...counts,total:audits.length,retryable,overdue,recent:audits.slice(0,20)};}
export function translationTasksReadyForRetry(queue=[],now=Date.now()){return queue.filter(task=>task.status==="paused"&&task.nextRetryAt&&Date.parse(task.nextRetryAt)<=now&&!task.stale);}

export function resolveRunnerTranslationConflict(project,translationsByFile={},attemptId,fileId,unitId,action,actor="local-user"){const audits=project?.translationTaskAudit||[],attempt=audits.find(item=>item.id===attemptId);if(!attempt)throw new Error(`未找到任务尝试: ${attemptId}`);const conflicts=attempt.conflicts||[],conflict=conflicts.find(item=>item.unitId===unitId&&!item.resolution);if(!conflict)throw new Error(`未找到待处理译文冲突: ${unitId}`);if(!["KEEP_MANUAL","ACCEPT_MACHINE"].includes(action))throw new Error(`无效冲突处理动作: ${action}`);const unit=project?.analysis?.packages?.[fileId]?.translationUnits?.find(item=>item.id===unitId);if(!unit)throw new Error(`翻译单元已不存在: ${unitId}`);const at=new Date().toISOString(),resolutionId=`translation-conflict:${attemptId}:${unitId}:${Date.now()}`,nextConflicts=conflicts.map(item=>item===conflict?{...item,resolution:action,resolutionId,resolvedBy:actor,resolvedAt:at}:item),audit={id:resolutionId,attemptId,taskId:attempt.taskId,fileId,unitId,action,actor,existingHash:sha256Hex(String(conflict.existing||"")),incomingHash:sha256Hex(String(conflict.incoming||"")),createdAt:at},nextProject={...project,translationTaskAudit:audits.map(item=>item.id===attemptId?{...item,conflicts:nextConflicts}:item),translationConflictAudit:[audit,...(project.translationConflictAudit||[])].slice(0,2000)};if(action==="KEEP_MANUAL")return {project:nextProject,translationsByFile,resolution:nextConflicts.find(item=>item.unitId===unitId),audit};const fileRecords={...(translationsByFile[fileId]||{})},previous=normalizeTranslationRecord(fileRecords[unitId],unit),sourceHash=translationUnitSourceHash(unit);fileRecords[unitId]={...previous,text:conflict.incoming,source:"machine",sourceHash,status:"machine-translated",updatedAt:at,history:[...(previous.history||[]),{from:previous.status||"draft",to:"machine-translated",actor,reason:"人工接受冲突中的 Provider 译文",at,sourceHash}]};return {project:nextProject,translationsByFile:{...translationsByFile,[fileId]:fileRecords},resolution:nextConflicts.find(item=>item.unitId===unitId),audit};}
export function unresolvedRunnerTranslationConflicts(project,taskId=null){const rows=[];for(const attempt of project?.translationTaskAudit||[])for(const conflict of attempt.conflicts||[])if(!conflict.resolution&&(!taskId||attempt.taskId===taskId))rows.push({...conflict,attemptId:attempt.id,taskId:attempt.taskId});return rows;}

export function commitRunnerTranslationResult(currentProject,currentQueue,currentTranslations,attemptId,taskId,result,metadata={}){const attempt=(currentProject?.translationTaskAudit||[]).find(item=>item.id===attemptId);if(!attempt)throw new Error(`未找到任务尝试: ${attemptId}`);if(attempt.status!=="RUNNING")throw new Error(`任务尝试已经结束: ${attempt.status}`);const task=currentQueue.find(item=>item.id===taskId);if(!task||task.id!==attempt.taskId)throw new Error(`任务与执行尝试不一致: ${taskId}`);const units=new Map((currentProject?.analysis?.packages?.[task.fileId]?.translationUnits||[]).map(unit=>[unit.id,unit])),incoming=result?.translations||{},fileRecords={...(currentTranslations?.[task.fileId]||{})},conflicts=[],committed=[];for(const taskUnit of task.units||[]){const unit=units.get(taskUnit.unitId),text=typeof incoming[taskUnit.unitId]==="string"?incoming[taskUnit.unitId]:incoming[taskUnit.unitId]?.text;if(!unit||typeof text!=="string"||!text.trim())continue;const sourceLanguage=task.sourceLanguage||"auto",targetLanguage=task.targetLanguage||"zh-Hans",mixedLanguagePolicy=task.mixedLanguagePolicy||"preserve-foreign-quotes",mixedLanguageValidation=validateMixedLanguageTranslationWithOverrides(unit.source||"",text,sourceLanguage,mixedLanguagePolicy,unit.id,currentProject.mixedLanguageOverrides||{}),languageValidation=sourceLanguageValidation(unit.source||"",sourceLanguage),previous=normalizeTranslationRecord(fileRecords[taskUnit.unitId],unit,"manual",{sourceLanguage,targetLanguage}),sourceHash=translationUnitSourceHash(unit);if(previous.text&&previous.text!==text&&previous.source==="manual"){conflicts.push({unitId:taskUnit.unitId,existing:previous.text,incoming:text,reason:"人工译文优先，Provider 结果未覆盖"});continue;}fileRecords[taskUnit.unitId]={...previous,text,sourceHash,sourceLanguage,targetLanguage,directionHash:translationDirectionHash(sourceLanguage,targetLanguage),mixedLanguagePolicy,mixedLanguageValidation,sourceLanguageValidation:languageValidation,detectedSourceLanguage:languageValidation.profile.detectedLanguage,source:"machine",status:(mixedLanguageValidation.requiresReview||languageValidation.requiresReview)?"needs-review":"machine-translated",provider:{providerId:metadata.providerId||attempt.providerId||"unknown",model:metadata.model||attempt.model||null,requestId:metadata.requestId||attempt.requestId||null,batchId:metadata.batchId||attempt.batchId||null},updatedAt:new Date().toISOString(),history:[...(previous.history||[]),{from:previous.status||"draft",to:"machine-translated",actor:metadata.providerId||attempt.providerId||"provider",reason:"任务执行器 Provider 结果",at:new Date().toISOString(),sourceHash}]};committed.push(taskUnit.unitId);}const responseHash=sha256Hex(stableCanonicalJson({taskId,committed,translations:committed.map(id=>[id,fileRecords[id].text])})),at=new Date().toISOString(),nextProject=mergeTranslationTaskAttemptAudit(currentProject,attemptId,"SUCCEEDED",{finishedAt:at,responseHash,committedUnits:committed,conflicts}),nextQueue=updateTranslationQueue(currentQueue,taskId,{status:"completed",finishedAt:at,error:null,unitResults:result?.unitResults||task.unitResults||[]}),audit={id:`translation-provider:${attemptId}`,providerId:metadata.providerId||attempt.providerId||"unknown",model:metadata.model||attempt.model||null,requestId:metadata.requestId||attempt.requestId||null,batchId:metadata.batchId||attempt.batchId||null,successCount:committed.length,errorCount:conflicts.length,mixedLanguageReviewCount:committed.filter(id=>fileRecords[id]?.mixedLanguageValidation?.requiresReview).length,sourceLanguageReviewCount:committed.filter(id=>fileRecords[id]?.sourceLanguageValidation?.requiresReview).length,usage:metadata.usage||null,responseHash,createdAt:at};return {project:{...nextProject,translationProviderAudit:[audit,...(nextProject.translationProviderAudit||[])] .slice(0,1000)},translationQueue:nextQueue,translationsByFile:{...currentTranslations,[task.fileId]:fileRecords},committed,conflicts,audit};}

export function mergeTranslationTaskAttemptAudit(project,attemptId,nextStatus,patch={}){const audits=project?.translationTaskAudit||[],attempt=audits.find(item=>item.id===attemptId);if(!attempt)throw new Error(`未找到任务尝试: ${attemptId}`);if(attempt.status!=="RUNNING")throw new Error(`任务尝试已经结束: ${attempt.status}`);const allowed=new Set(["SUCCEEDED","FAILED","PAUSED","CANCELLED","INTERRUPTED"]);if(!allowed.has(nextStatus))throw new Error(`无效任务尝试终态: ${nextStatus}`);return {...project,translationTaskAudit:audits.map(item=>item.id===attemptId?{...item,...patch,status:nextStatus}:item)};}
export function mergeTranslationTaskTerminalState(currentProject,currentQueue,attemptId,nextStatus,taskPatch={},auditPatch={}){const attempt=(currentProject?.translationTaskAudit||[]).find(item=>item.id===attemptId);if(!attempt)throw new Error(`未找到任务尝试: ${attemptId}`);return {project:mergeTranslationTaskAttemptAudit(currentProject,attemptId,nextStatus,auditPatch),queue:updateTranslationQueue(currentQueue,attempt.taskId,taskPatch),taskId:attempt.taskId};}

export function translationTaskIdempotencyKey(task){return sha256Hex(stableCanonicalJson({id:task?.id||null,fileId:task?.fileId||null,unitIds:(task?.units||[]).map(unit=>unit.unitId),sourceTextHash:task?.sourceTextHash||null,unitManifestHash:task?.unitManifestHash||null,sourceLanguage:task?.sourceLanguage||"auto",targetLanguage:task?.targetLanguage||"zh-Hans",attempts:task?.attempts||0}));}
export function beginTranslationTaskAttempt(project,queue=[],taskId,provider={}){const task=queue.find(item=>item.id===taskId);if(!task)throw new Error(`未找到翻译任务: ${taskId}`);if(task.stale)throw new Error(`任务已过期: ${task.staleReason||taskId}`);if(!["pending","paused","failed"].includes(task.status))throw new Error(`任务状态不能开始执行: ${task.status}`);const key=translationTaskIdempotencyKey(task),existing=(project?.translationTaskAudit||[]).find(item=>item.idempotencyKey===key&&["RUNNING","SUCCEEDED"].includes(item.status));if(existing)throw new Error(`任务请求已经存在: ${existing.id}`);const at=new Date().toISOString(),attempt={id:`translation-attempt:${task.id}:${Date.now()}`,taskId:task.id,idempotencyKey:key,status:"RUNNING",providerId:provider.providerId||"unknown",model:provider.model||null,requestId:provider.requestId||null,batchId:provider.batchId||null,unitIds:(task.units||[]).map(unit=>unit.unitId),startedAt:at};return {project:{...project,translationTaskAudit:[attempt,...(project.translationTaskAudit||[])].slice(0,2000)},queue:updateTranslationQueue(queue,taskId,{status:"running",attempts:(task.attempts||0)+1,startedAt:at,lastAttemptId:attempt.id}),attempt};}
export function completeTranslationTaskAttempt(project,queue=[],attemptId,result={}){const audits=project?.translationTaskAudit||[],attempt=audits.find(item=>item.id===attemptId);if(!attempt)throw new Error(`未找到任务尝试: ${attemptId}`);if(attempt.status!=="RUNNING")throw new Error(`任务尝试已经结束: ${attempt.status}`);const at=new Date().toISOString(),success=result.success!==false,status=success?"SUCCEEDED":"FAILED",nextAudits=audits.map(item=>item.id===attemptId?{...item,status,finishedAt:at,error:result.error||null,usage:result.usage||null,responseHash:result.responseHash||null}:item),task=queue.find(item=>item.id===attempt.taskId),nextStatus=success?"completed":((task?.attempts||0)>=3?"failed":"paused");return {project:{...project,translationTaskAudit:nextAudits},queue:updateTranslationQueue(queue,attempt.taskId,{status:nextStatus,error:result.error||null,finishedAt:at})};}
export function translationRetryDelayMs(attempts,errorCode=null,options={}){const base=options.baseMs||2000,max=options.maxMs||120000,jitter=options.jitter??0.2;if(errorCode&&![408,409,425,429,500,502,503,504].includes(Number(errorCode)))return null;const raw=Math.min(max,base*Math.pow(2,Math.max(0,(attempts||1)-1))),factor=1-jitter+Math.random()*jitter*2;return Math.round(raw*factor);}
export function failTranslationTaskAttempt(project,queue=[],attemptId,error={},options={}){const audits=project?.translationTaskAudit||[],attempt=audits.find(item=>item.id===attemptId);if(!attempt)throw new Error(`未找到任务尝试: ${attemptId}`);if(attempt.status!=="RUNNING")throw new Error(`任务尝试已经结束: ${attempt.status}`);const task=queue.find(item=>item.id===attempt.taskId);if(!task)throw new Error(`未找到翻译任务: ${attempt.taskId}`);const at=new Date().toISOString(),retryDelayMs=translationRetryDelayMs(task.attempts,error.code,options),terminal=(task.attempts||0)>=3||retryDelayMs===null,nextStatus=terminal?"failed":"paused",nextRetryAt=terminal?null:new Date(Date.now()+retryDelayMs).toISOString(),nextAudits=audits.map(item=>item.id===attemptId?{...item,status:"FAILED",finishedAt:at,error:{message:error.message||String(error),code:error.code||null,retryable:!terminal},nextRetryAt}:item);return {project:{...project,translationTaskAudit:nextAudits},queue:updateTranslationQueue(queue,task.id,{status:nextStatus,error:error.message||String(error),finishedAt:at,nextRetryAt}),retryable:!terminal,nextRetryAt};}
export function commitTranslationTaskProviderResult(project,queue=[],translationsByFile={},attemptId,payload={}){const audits=project?.translationTaskAudit||[],attempt=audits.find(item=>item.id===attemptId);if(!attempt)throw new Error(`未找到任务尝试: ${attemptId}`);if(attempt.status!=="RUNNING")throw new Error(`任务尝试已经结束: ${attempt.status}`);const task=queue.find(item=>item.id===attempt.taskId);if(!task)throw new Error(`未找到翻译任务: ${attempt.taskId}`);if(payload.fileId!==task.fileId)throw new Error("Provider 结果文件与任务不一致");const expected=(task.units||[]).map(unit=>unit.unitId),actual=payload.unitIds||[];if(expected.length!==actual.length||expected.some((id,index)=>id!==actual[index]))throw new Error("Provider 结果单元顺序与任务不一致");const ingestion=ingestMachineTranslationResult(project,translationsByFile,{...payload,providerId:payload.providerId||attempt.providerId,model:payload.model||attempt.model,requestId:payload.requestId||attempt.requestId,batchId:payload.batchId||attempt.batchId});if(ingestion.errors.length)throw new Error(`Provider 结果存在 ${ingestion.errors.length} 个单元错误`);const responseHash=sha256Hex(stableCanonicalJson({fileId:payload.fileId,unitIds:actual,translations:payload.translations})),completed=completeTranslationTaskAttempt(project,queue,attemptId,{success:true,usage:payload.usage,responseHash}),committed=commitProviderTranslationResults(completed.project,ingestion.translationsByFile,[{...payload,providerId:payload.providerId||attempt.providerId,model:payload.model||attempt.model,requestId:payload.requestId||attempt.requestId,batchId:payload.batchId||attempt.batchId}]);return {project:committed.project,queue:completed.queue,translationsByFile:committed.translationsByFile,attempt:committed.project.translationTaskAudit.find(item=>item.id===attemptId),providerAudits:committed.audits};}
export function pauseTranslationTaskAttempt(project,queue=[],attemptId,reason="用户请求安全暂停"){const audits=project?.translationTaskAudit||[],attempt=audits.find(item=>item.id===attemptId);if(!attempt)throw new Error(`未找到任务尝试: ${attemptId}`);if(attempt.status!=="RUNNING")throw new Error(`任务尝试已经结束: ${attempt.status}`);const at=new Date().toISOString(),nextAudits=audits.map(item=>item.id===attemptId?{...item,status:"PAUSED",pausedAt:at,pauseReason:reason}:item);return {project:{...project,translationTaskAudit:nextAudits},queue:updateTranslationQueue(queue,attempt.taskId,{status:"paused",error:null,updatedAt:at})};}

export function cancelTranslationTaskAttempt(project,queue=[],attemptId,actor="local-user",reason="用户取消"){const audits=project?.translationTaskAudit||[],attempt=audits.find(item=>item.id===attemptId);if(!attempt)throw new Error(`未找到任务尝试: ${attemptId}`);if(attempt.status!=="RUNNING")throw new Error(`任务尝试已经结束: ${attempt.status}`);const at=new Date().toISOString(),nextAudits=audits.map(item=>item.id===attemptId?{...item,status:"CANCELLED",cancelledBy:actor,cancelledAt:at,cancelReason:reason}:item);return {project:{...project,translationTaskAudit:nextAudits},queue:updateTranslationQueue(queue,attempt.taskId,{status:"cancelled",error:reason,finishedAt:at})};}

export function recoverInterruptedTranslationAttempts(project,queue=[]){const at=new Date().toISOString(),interruptedIds=new Set((project?.translationTaskAudit||[]).filter(item=>item.status==="RUNNING").map(item=>item.taskId)),audits=(project?.translationTaskAudit||[]).map(item=>item.status==="RUNNING"?{...item,status:"INTERRUPTED",finishedAt:at,error:"工作区恢复时发现未完成请求"}:item),nextQueue=queue.map(task=>interruptedIds.has(task.id)&&task.status==="running"?{...task,status:"paused",error:"上次请求被中断，等待重试",updatedAt:at}:task);return {project:{...project,translationTaskAudit:audits},queue:nextQueue,interrupted:[...interruptedIds]};}

export function updateTranslationQueue(queue, taskId, patch) {
  const now = new Date().toISOString();
  const allowed = {
    pending: ["running", "cancelled"],
    running: ["paused", "completed", "failed", "cancelled"],
    paused: ["running", "cancelled"],
    failed: ["running", "cancelled"],
    completed: [],
    cancelled: []
  };
  let found = false;
  const next = queue.map(task => {
    if (task.id !== taskId) return task;
    found = true;
    const status = patch.status || task.status;
    if(task.stale&&status==="running")throw new Error(`任务已过期，不能继续运行: ${task.staleReason||task.id}`);
    if (!allowed[task.status]?.includes(status) && status !== task.status) {
      throw new Error(`非法任务状态转换: ${task.status} -> ${status}`);
    }
    return { ...task, ...patch, status, updatedAt: now };
  });
  if (!found) throw new Error(`未找到翻译任务: ${taskId}`);
  return next;
}

export function buildHarnessRequest(project, task, options = {}) {
  if (!project || !task) throw new Error("缺少项目或任务");
  return {
    protocol: "stwb.translation-task.v1",
    projectHash: project.projectHash,
    rulesetHash: project.rulesetHash || screeningRulesetHash({manualCommandStructures:project.manualCommandStructures||[],glossary:project.glossary||[]}),
    screeningRunId: project.screeningRunId || null,
    decisionMigration: project.decisionMigration || null,
    taskId: task.id,
    sourceLanguage: options.sourceLanguage || task.sourceLanguage || "auto",
    targetLanguage: options.targetLanguage || task.targetLanguage || "zh-Hans",
    mixedLanguagePolicy: options.mixedLanguagePolicy || task.mixedLanguagePolicy || "preserve-foreign-quotes",
    instructions: options.instructions || `保持脚本含义、人物称呼与上下文一致，只返回逐单元译文。${mixedLanguageInstruction(options.mixedLanguagePolicy || task.mixedLanguagePolicy)}`,
    units: task.units
  };
}

export function applyHarnessResponse(project, task, response, current = {}) {
  if (!project || !task) throw new Error("缺少项目或任务");
  const data = typeof response === "string" ? JSON.parse(response) : response;
  if (!data || data.protocol !== "stwb.translation-result.v1") throw new Error("翻译结果协议无效");
  if (data.projectHash !== project.projectHash) throw new Error("翻译结果项目哈希不匹配");
  if (data.taskId !== task.id) throw new Error("翻译结果任务 ID 不匹配");
  const expected = new Map(task.units.map(unit => [unit.unitId, unit]));
  const seen = new Set();
  const errors = [];
  const next = structuredClone(current);
  let imported = 0;
  for (const row of data.results || []) {
    if (seen.has(row.unitId)) { errors.push(`重复 unitId ${row.unitId}`); continue; }
    seen.add(row.unitId);
    if (!expected.has(row.unitId)) { errors.push(`任务外 unitId ${row.unitId}`); continue; }
    if (typeof row.translation !== "string" || !row.translation.trim()) { errors.push(`空译文 ${row.unitId}`); continue; }
    (next[task.fileId] ||= {})[row.unitId] = row.translation;
    imported++;
  }
  for (const unitId of expected.keys()) if (!seen.has(unitId)) errors.push(`缺少结果 ${unitId}`);
  return { translationsByFile: next, imported, errors, complete: imported === expected.size && errors.length === 0 };
}


export function reconcileTranslationQueue(project, queue = [], translationsByFile = {}) {
  if (!project) return [];
  const valid = new Map();
  for (const item of project.documents) {
    const pkg = project.analysis.packages[item.id];
    valid.set(item.id, new Set((pkg?.translationUnits || []).map(unit => unit.id)));
  }
  return queue.map(task => {
    const snapshot=validateTranslationTaskSnapshot(project,task);if(!snapshot.valid)return {...task,status:["completed","cancelled"].includes(task.status)?task.status:"paused",stale:true,staleReason:snapshot.reason,updatedAt:new Date().toISOString()};
    const known = valid.get(task.fileId);
    const units = known ? task.units.filter(unit => known.has(unit.unitId)) : [];
    const remaining = units.filter(unit => !translationsByFile[task.fileId]?.[unit.unitId]?.trim());
    if (!known || !units.length) return { ...task, status: "cancelled", stale: true, units: [], updatedAt: new Date().toISOString() };
    if (!remaining.length) return { ...task, status: "completed", stale: false, units, updatedAt: new Date().toISOString() };
    if (remaining.length !== task.units.length) return { ...task, status: task.status === "completed" ? "completed" : "paused", stale: false, units: remaining, updatedAt: new Date().toISOString() };
    return { ...task, stale: false };
  });
}

export function queueSummary(queue = []) {
  const summary = { total: queue.length, pending: 0, running: 0, paused: 0, completed: 0, failed: 0, cancelled: 0, stale:0, units: 0 };
  for (const task of queue) {
    if (summary[task.status] !== undefined) summary[task.status]++;
    if(task.stale)summary.stale++;
    summary.units += task.units?.length || 0;
  }
  return summary;
}

export function createTaskCheckpoint(task, translationsByFile = {}, reason = "manual") {
  if (!task) throw new Error("缺少任务");
  const completedUnitIds = task.units
    .filter(unit => translationsByFile[task.fileId]?.[unit.unitId]?.trim())
    .map(unit => unit.unitId);
  return {
    version: 1,
    taskId: task.id,
    fileId: task.fileId,
    reason,
    status: task.status,
    attempts: task.attempts,
    completedUnitIds,
    remainingUnitIds: task.units.map(unit => unit.unitId).filter(id => !completedUnitIds.includes(id)),
    savedAt: new Date().toISOString()
  };
}

export function diagnoseTranslationTask(task, now = Date.now(), options = {}) {
  if (!task) throw new Error("缺少任务");
  const staleMs = Math.max(1000, Number(options.staleMs || 120000));
  const maxAttempts = Math.max(1, Number(options.maxAttempts || 3));
  const updated = Date.parse(task.updatedAt || task.createdAt || 0);
  const idleMs = Number.isFinite(updated) ? Math.max(0, now - updated) : 0;
  const issues = [];
  if (task.status === "running" && idleMs >= staleMs) issues.push("运行状态长时间无更新");
  if ((task.attempts || 0) >= maxAttempts && task.status !== "completed") issues.push("重试次数达到上限");
  if (task.lastErrors?.length) issues.push(...task.lastErrors.map(error => `结果错误: ${error}`));
  if (task.stale) issues.push("任务已与当前项目结构脱节");
  return {
    taskId: task.id,
    idleMs,
    issues,
    healthy: issues.length === 0,
    recommendedAction: task.stale ? "cancel" : task.status === "running" && idleMs >= staleMs ? "pause-and-retry" : (task.attempts || 0) >= maxAttempts ? "manual-review" : "none"
  };
}

export function recoverInterruptedTasks(queue = [], now = Date.now(), options = {}) {
  const recovered = [];
  const next = queue.map(task => {
    const diagnostic = diagnoseTranslationTask(task, now, options);
    if (diagnostic.recommendedAction === "pause-and-retry") {
      recovered.push(task.id);
      return {
        ...task,
        status: "paused",
        interruption: {
          detectedAt: new Date(now).toISOString(),
          reason: "watchdog-timeout",
          previousStatus: "running"
        },
        updatedAt: new Date(now).toISOString()
      };
    }
    return task;
  });
  return { queue: next, recovered };
}

export function appendTaskEvent(task, type, detail = "") {
  if (!task) throw new Error("缺少任务");
  const event = { type, detail, at: new Date().toISOString() };
  return { ...task, events: [...(task.events || []), event].slice(-100), updatedAt: event.at };
}

export function claimTranslationTaskLease(task,currentLease,options={}){if(!task)throw new Error("缺少任务");const now=Number(options.now||Date.now()),owner=options.owner||"workbench-tab",status=taskLeaseStatus(currentLease,now);if(currentLease&&status.active&&currentLease.owner!==owner)throw new Error(`翻译任务正在由 ${currentLease.owner} 执行，剩余租约 ${Math.ceil(status.remainingMs/1000)} 秒`);if(currentLease&&status.active&&currentLease.owner===owner)return renewTaskLease(currentLease,{now});return createTaskLease(task,{...options,now,owner});}
export function releaseTranslationTaskLease(lease,owner,reason="任务结束"){if(!lease)return null;if(owner&&lease.owner!==owner)throw new Error("不能释放其他执行者的翻译任务租约");const at=new Date().toISOString();return {...lease,releasedAt:at,expiresAt:at,releaseReason:reason};}
export function recoverTranslationLeases(taskLeases={},now=Date.now()){const active={},expired=[];for(const [taskId,lease] of Object.entries(taskLeases||{})){const status=taskLeaseStatus(lease,now);if(status.active)active[taskId]=lease;else expired.push({...lease,taskId,expiredAt:new Date(now).toISOString()});}return {active,expired};}

export function createTaskLease(task, options = {}) {
  if (!task) throw new Error("缺少任务");
  const now = Number(options.now || Date.now());
  const leaseMs = Math.max(5000, Number(options.leaseMs || 120000));
  return {
    version: 1,
    taskId: task.id,
    leaseId: `${task.id}:${now}`,
    acquiredAt: new Date(now).toISOString(),
    heartbeatAt: new Date(now).toISOString(),
    expiresAt: new Date(now + leaseMs).toISOString(),
    leaseMs,
    owner: options.owner || "external-harness"
  };
}

export function renewTaskLease(lease, options = {}) {
  if (!lease) throw new Error("缺少任务租约");
  const now = Number(options.now || Date.now());
  return {
    ...lease,
    heartbeatAt: new Date(now).toISOString(),
    expiresAt: new Date(now + lease.leaseMs).toISOString()
  };
}

export function taskLeaseStatus(lease, now = Date.now()) {
  if (!lease) return { active: false, expired: true, remainingMs: 0 };
  const expires = Date.parse(lease.expiresAt);
  const remainingMs = Number.isFinite(expires) ? Math.max(0, expires - now) : 0;
  return { active: remainingMs > 0, expired: remainingMs <= 0, remainingMs };
}

export function applyHarnessProgress(project, task, progress, current = {}) {
  if (!project || !task) throw new Error("缺少项目或任务");
  const data = typeof progress === "string" ? JSON.parse(progress) : progress;
  if (!data || data.protocol !== "stwb.translation-progress.v1") throw new Error("进度协议无效");
  if (data.projectHash !== project.projectHash) throw new Error("进度项目哈希不匹配");
  if (data.taskId !== task.id) throw new Error("进度任务 ID 不匹配");
  const expected = new Set(task.units.map(unit => unit.unitId));
  const next = structuredClone(current);
  const errors = [];
  let accepted = 0;
  for (const row of data.results || []) {
    if (!expected.has(row.unitId)) { errors.push(`任务外 unitId ${row.unitId}`); continue; }
    if (typeof row.translation !== "string" || !row.translation.trim()) { errors.push(`空译文 ${row.unitId}`); continue; }
    (next[task.fileId] ||= {})[row.unitId] = row.translation;
    accepted++;
  }
  return {
    translationsByFile: next,
    accepted,
    errors,
    cursor: data.cursor || "",
    done: Boolean(data.done),
    heartbeatAt: data.heartbeatAt || new Date().toISOString()
  };
}

export function buildResumeRequest(project, task, checkpoint, lease) {
  if (!project || !task) throw new Error("缺少项目或任务");
  return {
    protocol: "stwb.translation-resume.v1",
    projectHash: project.projectHash,
    rulesetHash: project.rulesetHash || screeningRulesetHash({manualCommandStructures:project.manualCommandStructures||[],glossary:project.glossary||[]}),
    screeningRunId: project.screeningRunId || null,
    decisionMigration: project.decisionMigration || null,
    taskId: task.id,
    leaseId: lease?.leaseId || "",
    completedUnitIds: checkpoint?.completedUnitIds || [],
    remainingUnitIds: checkpoint?.remainingUnitIds || task.units.map(unit => unit.unitId),
    cursor: task.progressCursor || "",
    requestedAt: new Date().toISOString()
  };
}

export function validateHarnessEnvelope(payload, expected = {}) {
  const data = typeof payload === "string" ? JSON.parse(payload) : payload;
  const errors = [];
  if (!data || typeof data !== "object") return { ok: false, errors: ["消息不是对象"], data: null };
  const protocols = [
    "stwb.translation-task.v1",
    "stwb.translation-progress.v1",
    "stwb.translation-result.v1",
    "stwb.translation-resume.v1"
  ];
  if (!protocols.includes(data.protocol)) errors.push(`未知协议 ${data.protocol || "<empty>"}`);
  if (!data.projectHash) errors.push("缺少 projectHash");
  if (!data.taskId) errors.push("缺少 taskId");
  if (expected.projectHash && data.projectHash !== expected.projectHash) errors.push("projectHash 不匹配");
  if (expected.taskId && data.taskId !== expected.taskId) errors.push("taskId 不匹配");
  if (["stwb.translation-progress.v1", "stwb.translation-result.v1"].includes(data.protocol) && !Array.isArray(data.results)) errors.push("results 必须是数组");
  return { ok: errors.length === 0, errors, data };
}

export function protocolDiagnostics(project, queue = [], leases = {}, checkpoints = {}) {
  const tasks = queue.map(task => {
    const lease = taskLeaseStatus(leases[task.id]);
    const checkpoint = checkpoints[task.id];
    const diagnostic = diagnoseTranslationTask(task);
    return {
      taskId: task.id,
      status: task.status,
      units: task.units?.length || 0,
      leaseActive: lease.active,
      leaseRemainingMs: lease.remainingMs,
      checkpointSavedAt: checkpoint?.savedAt || "",
      completedAtCheckpoint: checkpoint?.completedUnitIds?.length || 0,
      remainingAtCheckpoint: checkpoint?.remainingUnitIds?.length || task.units?.length || 0,
      healthy: diagnostic.healthy,
      issues: diagnostic.issues,
      recommendedAction: diagnostic.recommendedAction
    };
  });
  return {
    version: 1,
    projectHash: project?.projectHash || "",
    generatedAt: new Date().toISOString(),
    summary: {
      tasks: tasks.length,
      activeLeases: tasks.filter(x => x.leaseActive).length,
      unhealthy: tasks.filter(x => !x.healthy).length,
      checkpointed: tasks.filter(x => x.checkpointSavedAt).length
    },
    tasks
  };
}

export function getCommandSlotSuggestions(project){
  if(!project?.reviewQueue)return [];
  const suspended=project.suspendedLearningModes||{};
  return buildCommandSlotSuggestions(project.reviewQueue,project.commandSlotHistory,project.commandSlotShadowReviewLedger).map(item=>{
    const modeId=`${item.contextKey}:${item.role}`;
    return suspended[modeId]?{...item,eligible:false,suspended:true,automation:{...item.automation,tier:"OBSERVE",mayPreclassify:false,requiresHumanConfirmation:true,sampleRate:1,reason:"抽样失败，模式已暂停，等待人工重新校准"}}:item;
  });
}

export function applyConfirmedCommandSlotSuggestion(project,suggestionId,planToken){
  const suggestion=getCommandSlotSuggestions(project).find(item=>item.id===suggestionId);
  if(!suggestion)throw new Error(`未找到槽位建议: ${suggestionId}`);
  if(suggestion.suspended||suggestion.automation?.mayPreclassify===false)throw new Error("该学习模式已暂停或不具备批量执行资格");
  const operationId=`batch-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  const snapshot={
    decisionLog:project.decisionLog,
    reviewQueue:project.reviewQueue,
    commandIntentHistory:project.commandIntentHistory,
    commandSlotHistory:project.commandSlotHistory,
    boundaryEvidenceLedger:project.boundaryEvidenceLedger,
    contextBoundaryRules:project.contextBoundaryRules,
    suspendedLearningModes:project.suspendedLearningModes,
    autoSamplingQueue:project.autoSamplingQueue,
    learningAlerts:project.learningAlerts,
    boundaryValidationAudit:project.boundaryValidationAudit,
    conflictResolutionHistory:project.conflictResolutionHistory,
    unknownRules:project.unknownRules,
    reviewLearning:project.reviewLearning,
    acceptedSchemas:project.acceptedSchemas,
    manualAnchorEvidence:project.manualAnchorEvidence,
    schemaHistory:project.schemaHistory,
    lifecycle:project.lifecycle
  };
  let next=applyCommandSlotSuggestion(project,suggestionId,planToken,(current,itemId,action,reason)=>decideProjectItem(current,itemId,action,reason,"MANUAL_BATCH_CONFIRMED",{updateEvidence:false,materializeRule:false}));
  const explicitRole=suggestion.role;
  if(explicitRole&&explicitRole!=="UNKNOWN")next={...next,commandSlotHistory:recordExplicitCommandSlotRole(next.commandSlotHistory||createCommandSlotHistory(),suggestion.command,suggestion.slotKey,explicitRole,"MANUAL_BATCH_CONFIRMED")};
  const receipt={operationId,suggestionId,planToken,command:suggestion.command,slotKey:suggestion.slotKey,role:suggestion.role,action:suggestion.recommendedAction,candidateCount:suggestion.candidates.length,candidateIds:suggestion.candidates.map(item=>item.itemId),appliedAt:new Date().toISOString(),status:"APPLIED",postStateToken:projectRollbackStateToken(next),snapshot};
  return {...next,batchOperations:[...(project.batchOperations||[]),receipt]};
}

export function rollbackCommandSlotBatch(project,operationId,reason="回滚批量审核"){
  return rollbackBatchOperation(project,operationId,reason);
}

export function rollbackBatchOperation(project,operationId,reason="回滚自动筛选批次"){
  const operation=(project.batchOperations||[]).find(item=>item.operationId===operationId);
  if(!operation||operation.status!=="APPLIED"||!operation.snapshot)throw new Error("未找到可回滚的批次");
  const laterApplied=(project.batchOperations||[]).some(item=>item.status==="APPLIED"&&item.appliedAt>operation.appliedAt);
  if(laterApplied)throw new Error("该批次之后还有其他批量操作，请先回滚最新批次");
  const currentToken=projectRollbackStateToken(project);
  if(!operation.postStateToken||currentToken!==operation.postStateToken)throw new Error("批次应用后项目状态已变化，禁止覆盖式回滚；请先撤销后续操作");
  const now=new Date().toISOString();
  return {...project,...operation.snapshot,batchOperations:(project.batchOperations||[]).map(item=>item.operationId===operationId?{...item,status:"ROLLED_BACK",sampleStatus:item.sampleStatus==="PENDING"?"CANCELLED":item.sampleStatus,rolledBackAt:now,rollbackReason:reason,snapshot:undefined}:item),autoSamplingQueue:(project.autoSamplingQueue||[]).map(item=>item.operationId===operationId&&item.status==="PENDING"?{...item,status:"CANCELLED",resolvedAt:now,reason}:item),learningAlerts:[...(project.learningAlerts||[]).filter(item=>item.operationId!==operationId),{id:`rollback:${operationId}:${Date.now()}`,operationId,severity:"INFO",message:`批次已原子回滚：${reason}`,createdAt:now}]};
}

export function getAppliedBatchOperations(project){
  return [...(project?.batchOperations||[])].filter(item=>item.status==="APPLIED").sort((a,b)=>b.appliedAt.localeCompare(a.appliedAt));
}

export function exportBatchAudit(project){
  return {version:1,projectHash:project?.projectHash??null,exportedAt:new Date().toISOString(),operations:(project?.batchOperations||[]).map(({snapshot,...operation})=>operation)};
}

export function applyModelReviewResults(project,results,{autoThreshold=.98,manualThreshold=.75,enableRuleMaterialization=false}={}){
  let next=project;const applied=[];const pending=[];const suggestions=new Map();
  for(const result of results){const item=next.reviewQueue.items.find(entry=>entry.id===result.itemId);if(!item||item.decision)continue;
    const ruleRole=item.unknown?.commandIntent?.primary;const inferred=ruleRole==="TEXT_OUTPUT"||ruleRole==="CHOICE_OUTPUT"?"TEXT":ruleRole==="RESOURCE_REFERENCE"?"RESOURCE":ruleRole==="ENTITY_REFERENCE"?"ENTITY":ruleRole==="FLOW_CONTROL"?"FLOW_TARGET":ruleRole==="DATA_ASSIGNMENT"?"DATA":null;const agreement=!inferred||inferred===result.role;
    const auto=result.role!=="UNKNOWN"&&result.confidence>=autoThreshold&&agreement&&item.risk!=="HIGH";
    const action=result.role==="TEXT"?"CLASSIFY_UNKNOWN":result.role==="UNKNOWN"?"KEEP_UNKNOWN":"PROTECT_UNKNOWN";
    if(auto){const materialize=enableRuleMaterialization&&(result.passes??1)>=2&&result.confidence>=.99;next=decideProjectItem(next,item.id,action,`[AI审核] 模型自动审核 ${Math.round(result.confidence*100)}%：${result.reason}`,"AUTO_SUGGESTED",{semanticRole:result.role,updateEvidence:materialize,materializeRule:materialize});applied.push({...result,action,materialized:materialize});}
    else {pending.push({...result,agreement,risk:item.risk,requiresManual:true});if(result.role!=="UNKNOWN"&&result.confidence>=manualThreshold)suggestions.set(item.id,{role:result.role,confidence:result.confidence,reason:result.reason,action,passes:result.passes??1,agreement});}
  }
  if(suggestions.size)next={...next,reviewQueue:{...next.reviewQueue,items:next.reviewQueue.items.map(item=>{const suggestion=suggestions.get(item.id);return suggestion&&!item.decision?{...item,modelSuggestion:suggestion}:item;})}};
  return {...next,modelReview:{version:1,runAt:new Date().toISOString(),autoThreshold,manualThreshold,enableRuleMaterialization,applied,pending,suggested:suggestions.size,status:pending.length?"NEEDS_MANUAL":"COMPLETED"}};
}

export function sha256Hex(input){
 const bytes=new TextEncoder().encode(String(input)),length=bytes.length*8,size=((bytes.length+72)>>6)<<6,data=new Uint8Array(size);data.set(bytes);data[bytes.length]=128;const view=new DataView(data.buffer);view.setUint32(size-8,Math.floor(length/4294967296));view.setUint32(size-4,length>>>0);const k=[1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298],h=[1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225],w=new Uint32Array(64),r=(x,n)=>(x>>>n)|(x<<(32-n));for(let o=0;o<size;o+=64){for(let i=0;i<16;i++)w[i]=view.getUint32(o+i*4);for(let i=16;i<64;i++)w[i]=(w[i-16]+(r(w[i-15],7)^r(w[i-15],18)^(w[i-15]>>>3))+w[i-7]+(r(w[i-2],17)^r(w[i-2],19)^(w[i-2]>>>10)))>>>0;let[a,b,c,d,e,f,g,z]=h;for(let i=0;i<64;i++){const t1=(z+(r(e,6)^r(e,11)^r(e,25))+((e&f)^(~e&g))+k[i]+w[i])>>>0,t2=((r(a,2)^r(a,13)^r(a,22))+((a&b)^(a&c)^(b&c)))>>>0;z=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;}h[0]=(h[0]+a)>>>0;h[1]=(h[1]+b)>>>0;h[2]=(h[2]+c)>>>0;h[3]=(h[3]+d)>>>0;h[4]=(h[4]+e)>>>0;h[5]=(h[5]+f)>>>0;h[6]=(h[6]+g)>>>0;h[7]=(h[7]+z)>>>0;}return h.map(x=>x.toString(16).padStart(8,"0")).join("");
}

export function stableCanonicalJson(value){
 const seen=new WeakSet();const normalize=(input,inArray=false)=>{if(input===null)return null;const type=typeof input;if(type==="number")return Number.isFinite(input)?input:null;if(type==="string"||type==="boolean")return input;if(type==="undefined"||type==="function"||type==="symbol"||type==="bigint")return inArray?null:undefined;if(type!=="object")return input;if(seen.has(input))throw new Error("规范化 JSON 不支持循环引用");seen.add(input);let output;if(Array.isArray(input))output=input.map(item=>normalize(item,true));else {output={};for(const key of Object.keys(input).sort()){const normalized=normalize(input[key],false);if(normalized!==undefined)output[key]=normalized;}}seen.delete(input);return output;};const normalized=normalize(value,false);return JSON.stringify(normalized===undefined?null:normalized);
}

function structuralRuntime(project){
  const documents=project?.documents||[];
  const documentsHash=sha256Hex(stableCanonicalJson(documents.map(item=>({id:item.id,text:item.document?.text||""}))));
  const cached=project?.structuralCacheMeta;
  if(cached?.documentsHash===documentsHash&&Array.isArray(project?.structuralObservations)&&Array.isArray(project?.structuralClusters)){
    return {observations:project.structuralObservations,clusters:project.structuralClusters,meta:cached};
  }
  const observations=observeProjectStructure(documents);
  const clustering=clusterStructuralObservations(observations);
  return {observations,clusters:clustering.clusters||[],meta:{documentsHash,observerVersion:clustering.version||1,clusterVersion:clustering.version||1,cachedAt:new Date().toISOString()}};
}

export function refreshStructuralRuntime(project){
  const runtime=structuralRuntime(project);
  return {...project,structuralObservations:runtime.observations,structuralClusters:runtime.clusters,structuralCacheMeta:runtime.meta};
}

export function runActiveStructuralAfterScan(project){
  return refreshStructuralRuntime(project);
}