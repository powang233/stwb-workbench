export interface RollbackRelevantState {
  decisionLog?: {records?: Array<{itemId:string;action:string;decidedAt:string}>};
  commandIntentHistory?: {entries?: Array<{command:string;intent:string;positive:number;negative:number}>};
  commandSlotHistory?: {entries?: Array<{command:string;slotKey:string;role:string;positive:number;negative:number}>};
  lifecycle?: string;
  boundaryEvidenceLedger?: {entries?: Array<{boundaryId:string;positive:number;negative:number;status:string}>};
  contextBoundaryRules?: Array<{id:string;status:string;kind:string;value:string}>;
  suspendedLearningModes?: Record<string,{status?:string;operationId?:string;itemId?:string}>;
  autoSamplingQueue?: Array<{operationId:string;itemId:string;status:string}>;
  learningAlerts?: Array<{id:string;operationId:string;itemId:string}>;
  conflictResolutionHistory?: Array<{id:string;itemId:string;action:string;status:string;undoneAt?:string}>;
  unknownRules?: Array<{id:string;action?:string;scope?:string;itemId?:string}>;
  reviewLearning?: Array<{id:string;itemId:string;action:string;learn:boolean;evidenceSource:string}>;
  acceptedSchemas?: Array<{id?:string;token?:string;kind?:string;role?:string;cardinality?:string}>;
  manualAnchorEvidence?: Array<{id?:string;commandToken?:string;role?:string;status?:string}>;
  schemaHistory?: Array<{appliedAt?:string;kind?:string;token?:string;role?:string}>;
}

function stableRows(state:RollbackRelevantState):string[] {
  const decisions=(state.decisionLog?.records??[]).map(x=>`d:${x.itemId}:${x.action}:${x.decidedAt}`).sort();
  const intents=(state.commandIntentHistory?.entries??[]).map(x=>`i:${x.command}:${x.intent}:${x.positive}:${x.negative}`).sort();
  const slots=(state.commandSlotHistory?.entries??[]).map(x=>`s:${x.command}:${x.slotKey}:${x.role}:${x.positive}:${x.negative}`).sort();
  const boundaries=(state.boundaryEvidenceLedger?.entries??[]).map(x=>`b:${x.boundaryId}:${x.positive}:${x.negative}:${x.status}`).sort();
  const rules=(state.contextBoundaryRules??[]).map(x=>`r:${x.id}:${x.status}:${x.kind}:${x.value}`).sort();
  const suspended=Object.entries(state.suspendedLearningModes??{}).map(([id,x])=>`u:${id}:${x.status??""}:${x.operationId??""}:${x.itemId??""}`).sort();
  const samples=(state.autoSamplingQueue??[]).map(x=>`q:${x.operationId}:${x.itemId}:${x.status}`).sort();
  const alerts=(state.learningAlerts??[]).map(x=>`a:${x.id}:${x.operationId}:${x.itemId}`).sort();
  const conflicts=(state.conflictResolutionHistory??[]).map(x=>`c:${x.id}:${x.itemId}:${x.action}:${x.status}:${x.undoneAt??""}`).sort();
  const unknownRules=(state.unknownRules??[]).map(x=>`o:${x.id}:${x.action??""}:${x.scope??""}:${x.itemId??""}`).sort();
  const learning=(state.reviewLearning??[]).map(x=>`g:${x.id}:${x.itemId}:${x.action}:${x.learn}:${x.evidenceSource}`).sort();
  const schemas=(state.acceptedSchemas??[]).map(x=>`h:${x.id??""}:${x.token??""}:${x.kind??""}:${x.role??""}:${x.cardinality??""}`).sort();
  const anchors=(state.manualAnchorEvidence??[]).map(x=>`m:${x.id??""}:${x.commandToken??""}:${x.role??""}:${x.status??""}`).sort();
  const schemaHistory=(state.schemaHistory??[]).map(x=>`x:${x.appliedAt??""}:${x.kind??""}:${x.token??""}:${x.role??""}`).sort();
  return [`l:${state.lifecycle??""}`,...decisions,...intents,...slots,...boundaries,...rules,...suspended,...samples,...alerts,...conflicts,...unknownRules,...learning,...schemas,...anchors,...schemaHistory];
}

export function projectRollbackStateToken(state:RollbackRelevantState):string {
  const payload=stableRows(state).join("|");
  let hash=2166136261;
  for(let i=0;i<payload.length;i++){hash^=payload.charCodeAt(i);hash=Math.imul(hash,16777619);}
  return `state-${(hash>>>0).toString(16).padStart(8,"0")}`;
}
