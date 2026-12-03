import fs from "node:fs";
import path from "node:path";
const root=JSON.parse(fs.readFileSync("package.json","utf8"));
const ui=JSON.parse(fs.readFileSync("packages/workbench-ui/package.json","utf8"));
const errors=[];
const read=file=>fs.existsSync(file)?fs.readFileSync(file,"utf8"):"";
const coreChecks=[
 ["packages/screening-core/dist/unknown-review.js",["positionalCommandShape","{IDENT}"]],
 ["packages/screening-core/dist/entity-candidates.js",["classification?.label","pkg.segments"]],
 ["packages/screening-core/dist/scorer.js",["※■[0-9]"]],
 ["packages/screening-core/dist/validator.js",["best reconstructable result"]],
 ["packages/screening-core/dist/detectors/hard-rules.js",["derived-rule"]],
 ["packages/screening-core/dist/knowledge-executor.js",["multiline-","跨行对话连接空白","multiline-command","跨行命令续行"]],
 ["packages/screening-core/dist/active-learning-adapter.js",["buildActiveLearningInputs","buildActiveLearningQueueFromPackages","affectedFileCount","projectedUnknownReduction"]],
 ["packages/screening-core/dist/active-learning.js",["rankActiveLearningCandidates","候选规则意见相反","角色熵正在上升","可区分竞争子簇","commandCap","fileCap"]],
 ["packages/screening-core/dist/anchor-transfer-learning.js",["assessTransferredRules","rebindTransferredRulesToTarget","目标项目至少需要 3 个规则匹配样本","目标项目角色熵不低于 0.30"]],
 ["packages/screening-core/dist/project-signature.js",["buildProjectScriptSignature","compareProjectScriptSignatures","commandLayoutSimilarity","languageScriptSimilarity"]],
 ["packages/screening-core/dist/anchor-transfer.js",["assessAnchorKnowledgeTransfer","PROJECT_NATIVE","知识包作用域为 PROJECT_ONLY","目标项目至少需要 2 个独立证据"]],
 ["packages/screening-core/dist/anchor-monitoring.js",["calibrateAnchorOutcomes","evaluateAnchorDrift","applyAnchorDriftSafety","最近错误率超过 10%","漂移安全降级"]],
 ["packages/screening-core/dist/anchor-runtime.js",["buildActiveAnchorPackage","学习翻译单元与分段不一致","学习分段无法无损重组源文本","activeModelRevision"]],
 ["packages/screening-core/dist/anchor-activation.js",["activateAnchorKnowledgeRevision","applyActiveAnchorShadow","rollbackAnchorKnowledgeRevision","活动模型 revision 与影子报告不一致"]],
 ["packages/screening-core/dist/anchor-shadow.js",["previewAnchorKnowledgeShadow","SHADOW","activationEligible","reviewReduction","至少需要减少 3 个 UNKNOWN"]],
 ["packages/screening-core/dist/anchor-promotion.js",["promoteAnchorReviewItemsAtomic","角色与审批动作不一致","同一判别条件存在","project-anchor-knowledge"]],
 ["packages/screening-core/dist/anchor-review.js",["buildAnchorReviewQueue","APPROVE_TEXT","APPROVE_PROTECTED","sourceRoundTripRequired","structuralFingerprintRequired"]],
 ["packages/screening-core/dist/anchor-learning.js",["discoverAnchorLearning","READ_ONLY","rootEvidenceIds","strictPattern","structuralPattern","roleEntropy","overloadPenalty","存在非正文硬反例","discoverOverloadSubclusters","valueShape","正文子簇至少需要 2 个独立根证据","歧义子簇缺少独立根证据"]]
];
for(const [file,markers] of coreChecks){const text=read(file);if(!text)errors.push(`missing ${file}`);for(const marker of markers)if(!text.includes(marker))errors.push(`${file} missing marker ${marker}`);}
const html=read("packages/workbench-ui/dist/index.html");if(!html)errors.push("missing UI dist/index.html");
const assets=fs.existsSync("packages/workbench-ui/dist/assets")?fs.readdirSync("packages/workbench-ui/dist/assets").filter(x=>x.endsWith(".js")):[];
const uiBundle=assets.map(x=>read(path.join("packages/workbench-ui/dist/assets",x))).join("\n");
if(!uiBundle.includes("工作台")||!uiBundle.includes(ui.version))errors.push(`UI bundle missing app label or injected version ${ui.version}`);
if(!uiBundle.includes("{IDENT}"))errors.push("UI bundle missing current core marker {IDENT}");
if(root.version!==ui.version)errors.push(`root/UI version mismatch ${root.version}/${ui.version}`);
if(errors.length){console.error(errors.join("\n"));process.exit(1);}
console.log(`DIST_FRESHNESS_OK version=${root.version} coreFiles=${coreChecks.length} uiAssets=${assets.length}`);