export type Offset = number;
export type TokenKind =
  | "newline" | "whitespace" | "escape" | "quote" | "open-bracket"
  | "close-bracket" | "operator" | "number" | "identifier"
  | "language-text" | "symbol";

export interface Token {
  kind: TokenKind;
  start: Offset;
  end: Offset;
}

export type SpanKind =
  | "escape" | "variable" | "markup" | "comment" | "path"
  | "format-code" | "delimiter" | "attribute-key" | "operator"
  | "quoted-region" | "parameter" | "broken";

export interface Span {
  id: string;
  kind: SpanKind;
  start: Offset;
  end: Offset;
  confidence: number;
  source: "hard-rule" | "derived-rule" | "auto-derived";
  reason: string;
  parentId?: string;
  /** Controls whether this protected span also creates semantic segment boundaries. */
  boundaryPolicy?: "SPLIT" | "PRESERVE_INLINE" | "WRAP_SEMANTIC_UNIT";
}

export type Label = "PROTECTED" | "ENTITY" | "TEXT" | "UNKNOWN";
export type EntityRole = "SPEAKER" | "TERM";
export type TextRole = "DIALOGUE" | "NARRATION" | "UI" | "FREE";
export type Policy = "PROTECT" | "TRANSLATE_ENTITY" | "TRANSLATE_TEXT" | "KEEP";

export interface FeatureVector {
  length: number;
  nonSpaceLength: number;
  asciiRatio: number;
  cjkRatio: number;
  kanaRatio: number;
  letterRatio: number;
  digitRatio: number;
  punctuationRatio: number;
  hasSentenceEnd: boolean;
  hasDialogueWrapper: boolean;
  hasInlineNaturalQuote: boolean;
  hasCompleteNaturalSentence: boolean;
  hasCommandContext: boolean;
  isShort: boolean;
  isStandaloneLine: boolean;
  containsPathLike: boolean;
  containsAssignment: boolean;
  templateFrequency: number;
  nextNaturalLanguageRate: number;
  closedSetStrength: number;
}

export interface ScoreSet {
  PROTECTED: number;
  ENTITY: number;
  TEXT: number;
  UNKNOWN: number;
}

export interface Classification {
  label: Label;
  entityRole?: EntityRole;
  textRole?: TextRole;
  scores: ScoreSet;
  confidence: number;
  /** Difference between the highest and second-highest normalized scores. */
  margin?: number;
  /** 0 means decisive; 1 means the top labels are indistinguishable. */
  ambiguity?: number;
  /** Whether the decision should be surfaced for human review despite its label. */
  reviewRecommended?: boolean;
  reasons: string[];
  policy: Policy;
  /** Preserves evidence when a higher-priority semantic rule resolves the final label. */
  decisionTrace?: {
    strategy: "SCORER" | "SEMANTIC_OVERRIDE";
    scorer?: {label:Label;scores:ScoreSet;confidence:number;reasons:string[]};
    semantic?: {label:Label;reason:string};
    conflict?: boolean;
  };
}

export interface Segment {
  id: string;
  start: Offset;
  end: Offset;
  raw: string;
  hardSpan?: Span;
  features?: FeatureVector;
  classification?: Classification;
  semanticHint?: "SPEAKER" | "DIALOGUE" | "TERM" | "TEXT";
}

export type DocumentEncoding =
  | "utf8" | "utf8-bom" | "utf16le" | "utf16be"
  | "shift_jis" | "euc-jp" | "gbk" | "big5";

export interface DocumentMetadata {
  encoding: DocumentEncoding;
  newline: "LF" | "CRLF" | "CR" | "MIXED" | "NONE";
  finalNewline: boolean;
  bom: boolean;
}

export interface SourceDocument {
  text: string;
  metadata: DocumentMetadata;
  sourceName?: string;
}

export interface GlobalStats {
  templateFrequency: Map<string, number>;
  rawFrequency: Map<string, number>;
  nextNaturalLanguageRate: Map<string, number>;
}

export interface PlaceholderRecord {
  placeholder: string;
  raw: string;
  start: Offset;
  end: Offset;
  kind: string;
  checksum: string;
  movable: boolean;
}

export interface TranslationUnit {
  id: string;
  segmentId: string;
  source: string;
  start: Offset;
  end: Offset;
  sourceChecksum: string;
  label: "ENTITY" | "TEXT";
  role?: EntityRole | TextRole;
  leftContext: string;
  rightContext: string;
}

export type ProjectRuleKind = "command-prefix" | "speaker-key" | "text-key" | "term-key";
export type RuleStatus = "DISCOVERED" | "REVIEWED" | "ENABLED" | "DISABLED" | "REJECTED";
export interface ProjectRule {
  kind: ProjectRuleKind;
  token: string;
  evidenceCount: number;
  confidence: number;
  status: RuleStatus;
  samples: string[];
}
export interface ProjectProfile { version: 1; rules: ProjectRule[]; }

export type KnowledgeFamily = "scenario" | "programming" | "data" | "markup";
export type TemplateSlotShape = "EMPTY"|"NUMBER"|"PATH"|"IDENTIFIER"|"SHORT_LANGUAGE"|"LANGUAGE_TEXT"|"MIXED";
export interface DiscoveredTemplateSlot {index:number;shape:TemplateSlotShape;distinctValues:number;consistency:number;suggestedRole:"PROTECTED"|"SPEAKER"|"TEXT";open?:string;close?:string;}
export interface DiscoveredTemplate {token:string;evidenceCount:number;confidence:number;status:"DISCOVERED";slots:DiscoveredTemplateSlot[];samples:string[];}
export interface TemplateDiscoveryReport {version:1;templates:DiscoveredTemplate[];}
export interface TemplateDecision {token:string;status:"REVIEWED"|"ENABLED"|"DISABLED"|"REJECTED";slotRoles?:Record<number,"PROTECTED"|"SPEAKER"|"TEXT">;}
export interface TemplateReviewResult {version:1;pack:KnowledgePack;accepted:string[];rejected:string[];disabled:string[];}
export interface TemplateImpactChange {start:number;end:number;raw:string;before:Label;after:Label;role?:EntityRole|TextRole;}
export interface TemplateImpactReport {version:1;before:PackageStats;after:PackageStats;delta:{translationUnits:number;unknown:number;protectedItems:number};changed:TemplateImpactChange[];}
export interface ProjectDiscoveredTemplate extends DiscoveredTemplate {fileCount:number;fileCoverage:number;}
export interface ProjectTemplateDiscovery {version:1;fileCount:number;templates:ProjectDiscoveredTemplate[];parameterizedTemplates?:ParameterizedCommandTemplate[];}
export interface VersionedKnowledgePack extends KnowledgePack {revision:number;createdAt:string;sourceSummary:string;contentHash:string;}
export interface TemplateDriftItem {token:string;status:"STABLE"|"WEAKENED"|"DRIFTED"|"MISSING";reason:string;}
export interface TemplateDriftReport {version:1;packId:string;packRevision:number;items:TemplateDriftItem[];summary:{stable:number;weakened:number;drifted:number;missing:number};}
export type ReviewRisk = "LOW"|"MEDIUM"|"HIGH";
export type ReviewAction = "ACCEPT"|"PAUSE"|"REJECT"|"VIEW_IMPACT"|"CLASSIFY_UNKNOWN"|"PROTECT_UNKNOWN"|"KEEP_UNKNOWN";
export interface ReviewSourceKey {version:1;documentId:string;sourceTextHash:string;kind:string;start?:number;end?:number;normalizedShape?:string;}
export interface ReviewQueueItem {id:string;sourceKey?:ReviewSourceKey;kind:"CANDIDATE"|"CONFLICT"|"DRIFT"|"UNKNOWN_ITEM"|"UNKNOWN_CLUSTER";token:string;status:string;reason:string;risk:ReviewRisk;actions:ReviewAction[];impact?:TemplateImpactReport|UnknownImpactReport;decision?:DecisionRecord;parameterizedTemplate?:ParameterizedCommandTemplate;unknown?:{scope:UnknownRuleScope;raw?:string;shape:string;count:number;start?:number;end?:number;samples?:string[];occurrences?:Array<{documentId:string;segmentId:string;start:number;end:number;line:number;leftContext:string;raw:string;rightContext:string;rawLine:string;contextBlock:string;contextStartLine:number;contextEndLine:number}>;commandIntent?:CommandIntentSummary};}
export interface ReviewQueue {version:1;items:ReviewQueueItem[];summary:{high:number;medium:number;low:number};}
export type ProjectLifecycle = "UNSCANNED"|"NEEDS_REVIEW"|"READY"|"DRIFTED"|"BLOCKED";
export interface DecisionRecord {itemId:string;token:string;kind:"CANDIDATE"|"CONFLICT"|"DRIFT"|"UNKNOWN_ITEM"|"UNKNOWN_CLUSTER";action:Exclude<ReviewAction,"VIEW_IMPACT">;actor:string;reason:string;decidedAt:string;projectHash:string;sourceKey?:ReviewSourceKey;}
export interface DecisionLog {version:1;projectHash:string;records:DecisionRecord[];}
export interface KnowledgePackDiff {version:1;packId:string;fromRevision:number;toRevision:number;added:string[];removed:string[];changed:string[];}
export interface FileTemplateSnapshot {id:string;contentHash:string;sourceName:string;report:TemplateDiscoveryReport;}
export interface ProjectFileDiff {added:string[];changed:string[];removed:string[];unchanged:string[];}
export interface IncrementalProjectAnalysis {version:1;files:ProjectFileDiff;snapshots:Record<string,FileTemplateSnapshot>;affectedTokens:string[];reverseIndex:Record<string,string[]>;reusedFiles:number;reanalyzedFiles:number;}
export type UnknownAction = "TRANSLATE_NARRATION"|"TRANSLATE_DIALOGUE"|"TRANSLATE_UI"|"TRANSLATE_FREE"|"ENTITY_SPEAKER"|"ENTITY_TERM"|"PROTECT"|"KEEP_UNKNOWN";
export type UnknownRuleScope = "SEGMENT"|"EXACT_TEXT"|"NORMALIZED_SHAPE";
export interface UnknownOverrideRule {id:string;scope:UnknownRuleScope;action:UnknownAction;status:"ENABLED"|"DISABLED";actor:string;reason:string;projectHash:string;documentId?:string;sourceTextHash?:string;start?:number;end?:number;exactText?:string;shape?:string;}
export interface CommandSlotSummary {version:2;key:string;exactKey?:string;structure?:string;kind:"named"|"positional"|"flag"|"unbound";contextKey:string;commandFamily:string;argumentCount:number;valueShape:string;name?:string;index?:number;quotedIndex?:number;indexFromEnd?:number;leftType?:string;rightType?:string;value?:string;}
export interface CommandIntentSummary {command:string;slot?:CommandSlotSummary;primary:"TEXT_OUTPUT"|"CHOICE_OUTPUT"|"RESOURCE_REFERENCE"|"FLOW_CONTROL"|"DATA_ASSIGNMENT"|"ENTITY_REFERENCE"|"UNKNOWN";confidence:number;margin:number;ambiguous:boolean;hypotheses:Array<{intent:string;score:number;evidence:string[]}>;}
export interface UnknownReviewItem {segmentId:string;start:number;end:number;raw:string;leftContext:string;rightContext:string;normalizedShape:string;suggestedActions:readonly UnknownAction[];commandIntent?:CommandIntentSummary;}
export interface UnknownCluster {id:string;shape:string;count:number;segmentIds:string[];samples:string[];fingerprint?:{version:1;prefix:string;argumentCount:number;quotePattern:string;bracketPattern:string;assignmentCount:number};}
export interface UnknownReviewReport {version:1;items:UnknownReviewItem[];clusters:UnknownCluster[];}
export interface UnknownImpactChange {segmentId:string;raw:string;start:number;end:number;after:Label;role?:EntityRole|TextRole;}
export interface UnknownImpactReport {version:1;beforeUnknown:number;afterUnknown:number;deltaUnknown:number;changed:UnknownImpactChange[];}

export type ParameterValueRole = "TEXT"|"SPEAKER"|"TERM"|"PROTECTED"|"MIXED"|"UNKNOWN";
export interface ParameterTemplate {key:string;mode:"named"|"positional"|"flag";index?:number;cardinality:"1"|"0..1"|"0..N"|"1..N";role:ParameterValueRole;presence:number;samples:string[];}
export interface ParameterizedCommandTemplate {kind:"parameterized";token:string;argumentMode:"NAMED"|"POSITIONAL"|"MIXED";orderSensitive:boolean;evidenceCount:number;confidence:number;parameters:ParameterTemplate[];}
export type CommandTemplate =
  | {kind:"protect-rest";token:string}
  | {kind:"speaker-dialogue";token:string;separator:string;open:string;close:string}
  | ParameterizedCommandTemplate;
export interface SemanticRange {start:number;end:number;hint:"SPEAKER"|"DIALOGUE"|"TERM"|"TEXT";source:string;}
export interface KnowledgePack {
  id:string; family:KnowledgeFamily; extensions:string[]; notes:string;
  autoDiscovered?: boolean;
  lineComments?:string[]; blockComments?:Array<[string,string]>; stringDelimiters?:string[];
  commandPrefixes?:string[]; labelShapes?:string[]; tagPairs?:Array<[string,string]>; containerPairs?:Array<[string,string]>;
  blockOpeners?:string[]; statementTokens?:string[]; keywords?:string[]; dialogueShapes?:string[];
  translatableAttributes?:string[]; keyValueSeparator?:string; commandTemplates?:CommandTemplate[];
}
export interface KnowledgeCatalog {version:1;packs:KnowledgePack[];}
export interface KnowledgeSelection {extension:string;selectedPackIds:string[];packs:KnowledgePack[];}

export type OutputMode = "summary" | "translation" | "diagnostic" | "debug";
export interface ScreeningProgress { stage:string; completed:number; total:number; }

export interface ManualAnchorEvidence {documentId:string;start:number;end:number;decisionId:string;confidence:number;}

export interface ScreeningOptions {
  minAutoConfidence: number;
  protectUnknown: boolean;
  contextChars: number;
  namespaceSeed?: string;
  projectProfile?: ProjectProfile;
  verifyInvariants: boolean;
  maxFileChars: number;
  maxSegments: number;
  maxHardSpans: number;
  outputMode: OutputMode;
  retainProjectPackages: boolean;
  signal?: AbortSignal;
  onProgress?: (progress:ScreeningProgress)=>void;
  knowledgeCatalog?: KnowledgeCatalog;
  enabledKnowledgePackIds?: string[];
  unknownOverrideRules?: UnknownOverrideRule[];
  anchorKnowledgePack?: AnchorKnowledgePack;
  targetProjectSignature?: ProjectScriptSignature;
  manualAnchorEvidence?: ManualAnchorEvidence[];
}

export interface StructureNode { kind: SpanKind; raw: string; }
export interface StructureFingerprint { nodes: StructureNode[]; }

export interface PackageStats {
  segments:number;
  translationUnits:number;
  protectedItems:number;
  labelCounts:Record<Label,number>;
  unknownSamples:string[];
  reasonCounts:Record<string,number>;
}

export interface ScreeningPackage {
  version: 1;
  sourceText: string;
  metadata: DocumentMetadata;
  protectedText: string;
  namespace: string;
  segments: Segment[];
  placeholders: Record<string, PlaceholderRecord>;
  translationUnits: TranslationUnit[];
  diagnostics: string[];
  sourceFingerprint: StructureFingerprint;
  discoveredProfile: ProjectProfile;
  stats: PackageStats;
  outputMode: OutputMode;
  knowledgeSelection: KnowledgeSelection;
  knowledgeEvidence: string[];
  templateDiscovery: TemplateDiscoveryReport;
  anchorLearning?: AnchorLearningReport;
  anchorReviewQueue?: AnchorReviewQueue;
  anchorShadow?: AnchorShadowReport;
  anchorTransferAssessment?: AnchorKnowledgeTransferAssessment;
  activeModelRevision?: number;
  unknownReview: UnknownReviewReport;
  appliedUnknownRuleIds: string[];
}

export interface ProjectDocumentInput { id: string; document: SourceDocument; }
export interface RuleConflict { token:string; kinds:ProjectRuleKind[]; reason:string; }
export interface ProjectFileMetrics {
  id:string;
  before:{segments:number;translationUnits:number;unknown:number};
  after:{segments:number;translationUnits:number;unknown:number};
  delta:{translationUnits:number;unknown:number};
  discoveredRules:number;
}
export interface ProjectAnalysis {
  version:1;
  files:ProjectFileMetrics[];
  totals:{files:number;segments:number;translationUnits:number;unknown:number};
  mergedProfile:ProjectProfile;
  conflicts:RuleConflict[];
  packages:Record<string,ScreeningPackage>;
}

export interface DiagnosticReport {
  version: 1;
  summary: { segments:number; translationUnits:number; protectedItems:number; unknownSegments:number; };
  labelCounts: Record<Label,number>;
  protectionKinds: Record<string,number>;
  reasonCounts: Record<string,number>;
  unknownSamples: string[];
  discoveredRules: ProjectRule[];
  messages: string[];
}

export interface AppliedTranslation { unitId: string; text: string; }
export interface ValidationResult { ok: boolean; errors: string[]; restoredText?: string; }

export type AnchorTextEvidenceSource="MANUAL_CONFIRMED"|"HARD_LANGUAGE_EVIDENCE"|"INDEPENDENT_CLASSIFIER"|"MODEL_SUGGESTED"|"TEMPLATE_DERIVED";
export interface AnchorContextAtom {kind:"COMMAND_TOKEN"|"IDENTIFIER"|"NUMBER"|"PATH"|"LANGUAGE_TEXT"|"WHITESPACE"|"LINE_BREAK"|"DELIMITER"|"OPEN_CONTAINER"|"CLOSE_CONTAINER";raw:string;normalized:string;start:number;end:number;side:"LEFT"|"ANCHOR"|"RIGHT";charDistance:number;lineDistance:number;}
export interface AnchorContextFingerprint {strict:string;structural:string;semantic:string;strictPattern:string;structuralPattern:string;}
export interface AnchorTextAnchor {id:string;documentId:string;start:number;end:number;raw:string;normalizedText:string;segmentId:string;evidence:{source:AnchorTextEvidenceSource;strength:"STRONG"|"CONTEXTUAL"|"WEAK";confidence:number;reasons:string[];rootEvidenceIds:string[]};boundary:{lineCount:number;startsAtLineBoundary:boolean};context:{left:AnchorContextAtom[];right:AnchorContextAtom[];commandToken?:string;lineRelation:"INLINE"|"NEXT_LINE";fingerprint:AnchorContextFingerprint};}
export interface AnchorLearningExample {id:string;anchorId?:string;documentId:string;raw:string;role:"TEXT"|"PATH"|"NUMBER"|"IDENTIFIER";weight:number;rootEvidenceIds:string[];}
export interface AnchorOverloadSubcluster {id:string;role:"TEXT"|"PATH"|"NUMBER"|"IDENTIFIER"|"AMBIGUOUS";discriminator:{containerPairs:string[];linePolicies:Array<"INLINE"|"NEXT_LINE">;valueShape:string};examples:AnchorLearningExample[];support:number;entropy:number;publishable:boolean;blockers:string[];}
export interface AnchorLearningCandidate {id:string;status:"OBSERVED"|"CANDIDATE";commandToken?:string;structuralFingerprint:string;strictFingerprints:string[];linePolicies:Array<"INLINE"|"NEXT_LINE">;support:{positiveCount:number;negativeCount:number;ambiguousCount:number;independentPositiveCount:number;distinctTextValues:number;fileCount:number};examples:{positives:AnchorLearningExample[];negatives:AnchorLearningExample[];ambiguous:AnchorLearningExample[]};score:{total:number;components:{positiveSupport:number;diversitySupport:number;negativePenalty:number;ambiguityPenalty?:number;overloadPenalty?:number};canSuggest:boolean;canAutoActivate:false;blockers:string[]};roleEntropy?:number;overloaded?:boolean;subclusters?:AnchorOverloadSubcluster[];}
export interface AnchorLearningReport {version:1;mode:"READ_ONLY";anchors:AnchorTextAnchor[];candidates:AnchorLearningCandidate[];summary:{anchors:number;candidates:number;observed:number;blocked:number};}

export type AnchorReviewRisk="HIGH"|"MEDIUM"|"LOW";
export type AnchorReviewAction="APPROVE_TEXT"|"APPROVE_PROTECTED"|"KEEP_CANDIDATE"|"REJECT";
export interface AnchorReviewImpact {estimated:{matched:number;toText:number;toProtected:number;ambiguous:number};changed:Array<{documentId:string;raw:string;beforeRole:string;afterRole:string;risk:"LOW"|"MEDIUM"|"HIGH";evidenceIds:string[]}>;safety:{readOnly:true;sourceRoundTripRequired:true;structuralFingerprintRequired:true;blockers:string[]};}
export interface AnchorReviewItem {id:string;candidateId:string;subclusterId:string;commandToken:string;role:"TEXT"|"PATH"|"NUMBER"|"IDENTIFIER"|"AMBIGUOUS";status:"READY"|"BLOCKED";risk:AnchorReviewRisk;reason:string;actions:AnchorReviewAction[];discriminator:AnchorOverloadSubcluster["discriminator"];examples:AnchorLearningExample[];impact:AnchorReviewImpact;}
export interface AnchorReviewQueue {version:1;mode:"READ_ONLY";items:AnchorReviewItem[];summary:{high:number;medium:number;low:number;ready:number;blocked:number};}

export interface AnchorKnowledgeRule {id:string;commandToken:string;role:"TEXT"|"PROTECTED";valueShape:string;linePolicies:Array<"INLINE"|"NEXT_LINE">;status:"ENABLED"|"DISABLED";source:{candidateId:string;subclusterId:string;reviewItemId:string;actor:string;reason:string;approvedAt:string};evidence:{support:number;exampleIds:string[];rootEvidenceIds:string[]};}
export interface AnchorPromotionAudit {id:string;decidedAt:string;actors:string[];reviewItemIds:string[];addedRuleIds:string[];committed:boolean;errors:string[];}
export interface AnchorKnowledgePack {version:1;revision:number;id:string;createdAt:string;updatedAt:string;projectScope?:AnchorKnowledgeScope;sourceSignature?:ProjectScriptSignature;rules:AnchorKnowledgeRule[];audit:AnchorPromotionAudit[];}
export interface AnchorPromotionDecision {reviewItemId:string;action:"APPROVE_TEXT"|"APPROVE_PROTECTED";actor:string;reason:string;decidedAt:string;}
export interface AnchorPromotionResult {committed:boolean;pack:AnchorKnowledgePack;addedRuleIds:string[];errors:string[];audit:AnchorPromotionAudit;}

export interface AnchorShadowChange {segmentId:string;start:number;end:number;raw:string;before:Label;after:Label;ruleId:string;risk:"LOW"|"MEDIUM"|"HIGH";evidenceIds:string[];}
export interface AnchorShadowReport {version:1;mode:"SHADOW";packRevision:number;changes:AnchorShadowChange[];summary:{matched:number;unknownReduction:number;reviewReduction:number;toText:number;toProtected:number;highRisk:number;mediumRisk:number;lowRisk:number};gates:{sourceRoundTrip:boolean;structuralFingerprint:boolean;hardRuleConflicts:number;manualDecisionReversals:number;highRiskChanges:number;unknownReduction:number;reviewReduction:number};activationEligible:boolean;blockers:string[];}

export interface AnchorModelRevision {revision:number;pack:AnchorKnowledgePack;activatedAt:string;actor:string;reason:string;}
export interface AnchorActivationAudit {id:string;type:"ACTIVATE"|"ROLLBACK";actor:string;reason:string;at:string;fromRevision:number|null;toRevision:number|null;committed:boolean;errors:string[];}
export interface AnchorModelState {version:1;activeRevision:number|null;history:AnchorModelRevision[];audits:AnchorActivationAudit[];}
export interface AnchorActivationResult {committed:boolean;state:AnchorModelState;errors:string[];audit:AnchorActivationAudit;}

export interface AnchorActivePackageDiff {baselineTranslationUnits:number;activeTranslationUnits:number;baselineProtectedItems:number;activeProtectedItems:number;changedSegments:number;}
export type AnchorActivePackageResult={ok:true;errors:[];package:ScreeningPackage;diff:AnchorActivePackageDiff}|{ok:false;errors:string[]};

export interface AnchorReviewedOutcome {id:string;ruleId:string;predictedScore:number;correct:boolean;hardConflict:boolean;reviewedAt:string;}
export interface AnchorCalibrationBand {min:number;max:number;reviewed:number;correct:number;empiricalPrecision:number;autoEligible:boolean;}
export interface AnchorCalibrationReport {version:1;bands:AnchorCalibrationBand[];summary:{reviewed:number;correct:number;hardConflicts:number;autoEligibleBands:number};}
export interface AnchorDriftRule {ruleId:string;status:"ACTIVE"|"WEAKENED"|"SHADOW_ONLY"|"DRIFTED"|"UNOBSERVED";recentReviewed:number;recentIncorrect:number;errorRate:number;hardConflicts:number;reasons:string[];}
export interface AnchorDriftReport {version:1;packRevision:number;rules:AnchorDriftRule[];summary:{active:number;weakened:number;shadowOnly:number;drifted:number;unobserved:number};recommendedMode:"ACTIVE"|"WEAKENED"|"SHADOW_ONLY";}

export type AnchorPortability="PROJECT_ONLY"|"PROJECT_FAMILY"|"CROSS_PROJECT_CANDIDATE"|"GLOBAL_VERIFIED";
export interface ProjectScriptSignature {version:1;projectId:string;signatureId:string;fileProfile:{extensions:Record<string,number>};commandProfile:{prefixes:Record<string,number>;tokens:Record<string,number>;layouts:Record<string,number>};structuralProfile:{quotePairs:Record<string,number>;inlineCommandRatio:number;multilineCommandRatio:number;assignmentRatio:number};languageProfile:{scripts:Record<string,number>;dominantScripts:string[]};sample:{fileCount:number;commandCount:number;textAnchorCount:number};}
export interface ProjectCompatibilityScore {total:number;components:{extensionSimilarity:number;commandVocabularySimilarity:number;commandLayoutSimilarity:number;containerSimilarity:number;lineBoundarySimilarity:number;languageScriptSimilarity:number};evidence:{sharedCommands:string[];missingRequiredCommands:string[];conflictingLayouts:string[]};decision:"INCOMPATIBLE"|"OBSERVE_ONLY"|"SHADOW_ONLY"|"REVIEW_REQUIRED"|"COMPATIBLE";}
export interface AnchorKnowledgeScope {sourceProjectId:string;sourceSignatureId:string;portability:AnchorPortability;}
export interface AnchorKnowledgeTransferAssessment {packRevision:number;sourceProjectId:string;targetProjectId:string;compatibility:ProjectCompatibilityScore;allowedMode:"REJECT"|"OBSERVE_ONLY"|"SHADOW_ONLY"|"REVIEW_REQUIRED"|"PROJECT_NATIVE";transferWeight:number;blockers:string[];}

export interface AnchorTransferTargetExample {id:string;sourceRuleId:string;observedRole:"TEXT"|"PROTECTED";independentEvidence:boolean;hardConflict:boolean;layoutSimilarity:number;}
export interface AnchorRuleTransferAssessment {ruleId:string;targetMatches:number;positiveMatches:number;hardCounterexamples:number;ambiguousMatches:number;layoutSimilarity:number;roleEntropy:number;mode:"REJECT"|"SHADOW"|"REVIEW";blockers:string[];}
export type AnchorTransferRebindResult={committed:true;errors:[];pack:AnchorKnowledgePack}|{committed:false;errors:string[]};

export interface ActiveLearningInput {id:string;documentId:string;segmentId:string;raw:string;commandToken:string;predictedScore:number;decisionThreshold:number;margin:number;ambiguity:number;ruleVotes:Record<string,number>;affectedFileCount:number;matchCount:number;projectedUnknownReduction:number;commandSeen:boolean;layoutSeen:boolean;containerSeen:boolean;linePolicySeen:boolean;previousRoleEntropy:number;currentRoleEntropy:number;newCounterexampleRatio:number;competingSubclusters:number;featureRarity:number;boundaryRelevance:number;hardConflict:boolean;}
export interface ActiveLearningScoreBreakdown {disagreement:number;uncertainty:number;impact:number;novelty:number;entropyGrowth:number;discriminationGain:number;}
export interface ActiveLearningCandidate extends ActiveLearningInput {scores:ActiveLearningScoreBreakdown;total:number;reasons:string[];}
export interface ActiveLearningQueue {version:1;items:ActiveLearningCandidate[];summary:{input:number;selected:number;hardConflicts:number;averageScore:number;commandCap:number;fileCap:number};}