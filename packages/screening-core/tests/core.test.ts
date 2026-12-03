import { describe, expect, it } from "vitest";
import { detectMetadata, screenDocument, applyTranslations, lexLosslessly, tokenText } from "../src/index.js";
import { detectStringSyntax } from "../src/detectors/strings.js";

const source='@talk name="夏树" text="今日は寒い。\\n帰りたい。"\r\n【美雪】\r\n「そうですね。」\r\n';

describe("V1 core",()=>{
  it("lexes losslessly",()=>expect(lexLosslessly(source).map(x=>tokenText(source,x)).join("")).toBe(source));

  it("respects escaped and doubled quotes",()=>{
    const spans=detectStringSyntax('text="a\\\"b" other="c""d"');
    expect(spans.filter(x=>x.kind==="broken")).toHaveLength(0);
    expect(spans.filter(x=>x.kind==="delimiter")).toHaveLength(4);
    expect(spans.some(x=>x.kind==="escape")).toBe(true);
  });

  it("exposes quoted language values while protecting syntax",()=>{
    const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{namespaceSeed:"TEST",minAutoConfidence:.2});
    expect(pkg.translationUnits.some(x=>x.source.includes("今日は寒い"))).toBe(true);
    expect(Object.values(pkg.placeholders).some(x=>x.kind==="attribute-key")).toBe(true);
  });

  it("screens and restores protected structure",()=>{
    const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{namespaceSeed:"TEST",minAutoConfidence:.2});
    const translations=pkg.translationUnits.map(u=>({unitId:u.id,text:`译:${u.source}`}));
    const result=applyTranslations(pkg,translations);
    expect(result.ok).toBe(true);
    expect(result.restoredText).toContain("\\n");
    expect(result.restoredText?.endsWith("\r\n")).toBe(true);
  });

  it("rejects missing translations",()=>{
    const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{namespaceSeed:"TEST2",minAutoConfidence:.2});
    const result=applyTranslations(pkg,[]);
    expect(pkg.translationUnits.length).toBeGreaterThan(0);
    expect(result.ok).toBe(false);
  });
});

describe("sequence refinement and structure fingerprint",()=>{
  it("discovers unmarked repeated speaker slots",()=>{
    const source="夏树\n今天真冷。\n\n美雪\n是啊。\n";
    const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{namespaceSeed:"SLOT",minAutoConfidence:.2});
    expect(pkg.translationUnits.some(x=>x.source==="夏树"&&x.role==="SPEAKER")).toBe(true);
    expect(pkg.translationUnits.some(x=>x.source==="美雪"&&x.role==="SPEAKER")).toBe(true);
    expect(pkg.translationUnits.some(x=>x.source==="今天真冷。"&&x.role==="SPEAKER")).toBe(false);
    expect(pkg.diagnostics.some(x=>x.includes("人物槽二轮修正"))).toBe(true);
  });

  it("rejects structural syntax injected by a translation",()=>{
    const source='text="你好，{name}。"\n';
    const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{namespaceSeed:"FP",minAutoConfidence:.2});
    const translations=pkg.translationUnits.map((u,i)=>({unitId:u.id,text:i===0?"Hello ${evil}":u.source}));
    const result=applyTranslations(pkg,translations);
    expect(result.ok).toBe(false);
    expect(result.errors.some(x=>x.includes("结构节点"))).toBe(true);
  });
});

describe("portable protection and markup values",()=>{
  it("uses a stable browser-safe checksum",async()=>{
    const { checksum }=await import("../src/protection.js");
    expect(checksum("夏树")).toBe(checksum("夏树"));
    expect(checksum("夏树")).not.toBe(checksum("美雪"));
    expect(checksum("夏树")).toHaveLength(16);
  });

  it("extracts translatable markup attribute values without exposing syntax",()=>{
    const source='<button title="开始游戏" data-id="menu_01">继续</button>\n';
    const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{namespaceSeed:"HTML",minAutoConfidence:.2});
    expect(pkg.translationUnits.some(x=>x.source==="开始游戏"&&x.label==="TEXT")).toBe(true);
    expect(pkg.translationUnits.some(x=>x.source.includes("button"))).toBe(false);
    expect(Object.values(pkg.placeholders).some(x=>x.kind==="markup")).toBe(true);
  });
});

describe("project-local rule profiles",()=>{
  it("discovers repeated command prefixes as data-only rules",()=>{
    const source="@portrait a\n你好。\n@portrait b\n再见。\n";
    const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{namespaceSeed:"DISC",minAutoConfidence:.2});
    expect(pkg.discoveredProfile.rules.some(x=>x.kind==="command-prefix"&&x.token==="@portrait"&&x.evidenceCount===2)).toBe(true);
  });

  it("applies a custom speaker key without executable regex",()=>{
    const source='whois="夏树"\n「你好。」\n';
    const profile={version:1 as const,rules:[{kind:"speaker-key" as const,token:"whois",evidenceCount:3,confidence:.95,status:"ENABLED" as const,samples:[]}]};
    const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{namespaceSeed:"RULE",minAutoConfidence:.2,projectProfile:profile});
    expect(pkg.translationUnits.some(x=>x.source==="夏树"&&x.role==="SPEAKER")).toBe(true);
  });

  it("ignores unsafe project rule tokens",()=>{
    const source='name="夏树"\n';
    const profile={version:1 as const,rules:[{kind:"speaker-key" as const,token:".*",evidenceCount:9,confidence:.99,status:"ENABLED" as const,samples:[]}]};
    expect(()=>screenDocument({text:source,metadata:detectMetadata(source)},{namespaceSeed:"SAFE",projectProfile:profile})).not.toThrow();
  });
});

describe("profile validation and diagnostic reports",()=>{
  it("round-trips a reviewed project profile",async()=>{
    const { parseProjectProfile, serializeProjectProfile }=await import("../src/profile.js");
    const profile={version:1 as const,rules:[{kind:"speaker-key" as const,token:"whois",evidenceCount:4,confidence:.9,status:"REVIEWED" as const,samples:['whois="夏树"']}]};
    expect(parseProjectProfile(serializeProjectProfile(profile))).toEqual(profile);
  });

  it("rejects unsafe profile tokens",async()=>{
    const { parseProjectProfile }=await import("../src/profile.js");
    expect(()=>parseProjectProfile('{"version":1,"rules":[{"kind":"speaker-key","token":".*","status":"ENABLED"}]}')).toThrow();
  });

  it("reports labels, unknown samples and discovered evidence",async()=>{
    const { buildDiagnosticReport }=await import("../src/report.js");
    const source="@portrait a\n你好。\n@portrait b\n再见。\n???\n";
    const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{namespaceSeed:"REP",minAutoConfidence:.2});
    const report=buildDiagnosticReport(pkg);
    expect(report.summary.translationUnits).toBe(pkg.translationUnits.length);
    expect(report.discoveredRules[0]?.samples.length).toBeGreaterThan(0);
  });
});

describe("multi-file project analysis",()=>{
  it("merges evidence across files without enabling discoveries",async()=>{
    const { analyzeProject }=await import("../src/project.js");
    const docs=[
      {id:"a.ks",document:{text:"@portrait a\n你好。\n",metadata:detectMetadata("@portrait a\n你好。\n")}},
      {id:"b.ks",document:{text:"@portrait b\n再见。\n",metadata:detectMetadata("@portrait b\n再见。\n")}}
    ];
    const result=analyzeProject(docs,{namespaceSeed:"BATCH",minAutoConfidence:.2});
    const rule=result.mergedProfile.rules.find(x=>x.token==="@portrait");
    expect(rule?.evidenceCount).toBe(2);
    expect(rule?.status).toBe("DISCOVERED");
    expect(result.totals.files).toBe(2);
  });

  it("detects conflicting semantic keys and disables them",async()=>{
    const { mergeProjectProfiles }=await import("../src/project.js");
    const base={evidenceCount:3,confidence:.9,status:"REVIEWED" as const,samples:[]};
    const result=mergeProjectProfiles([
      {version:1,rules:[{...base,kind:"speaker-key",token:"who"}]},
      {version:1,rules:[{...base,kind:"text-key",token:"who"}]}
    ]);
    expect(result.conflicts).toHaveLength(1);
    expect(result.profile.rules.every(x=>x.status==="DISABLED")).toBe(true);
  });

  it("reports before and after impact of an enabled profile",async()=>{
    const { analyzeProject }=await import("../src/project.js");
    const text='whois="夏树"\n「你好。」\n';
    const profile={version:1 as const,rules:[{kind:"speaker-key" as const,token:"whois",evidenceCount:3,confidence:.95,status:"ENABLED" as const,samples:[]}]};
    const result=analyzeProject([{id:"scene.txt",document:{text,metadata:detectMetadata(text)}}],{namespaceSeed:"IMPACT",minAutoConfidence:.2,projectProfile:profile,retainProjectPackages:true});
    expect(result.packages["scene.txt"]?.translationUnits.some(x=>x.source==="夏树"&&x.role==="SPEAKER")).toBe(true);
    expect(result.files[0]?.after.translationUnits).toBeGreaterThanOrEqual(result.files[0]!.before.translationUnits);
  });
});

describe("performance safeguards",()=>{
  it("restores many placeholders in one pass",()=>{const source=Array.from({length:200},(_,i)=>`text="第${i}行。"`).join("\n")+"\n";const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{namespaceSeed:"LINEAR",minAutoConfidence:.2});const result=applyTranslations(pkg,pkg.translationUnits.map(x=>({unitId:x.id,text:`译:${x.source}`})));expect(result.ok).toBe(true);});
  it("fails closed when resource budgets are exceeded",()=>{const source="你好。\n".repeat(10);expect(()=>screenDocument({text:source,metadata:detectMetadata(source)},{maxFileChars:5})).toThrow(/超过预算/);});
  it("can enable offset-only invariant verification",()=>{const source='name="夏树"\n「你好。」\n';expect(()=>screenDocument({text:source,metadata:detectMetadata(source)},{verifyInvariants:true})).not.toThrow();});
});

describe("low-memory output modes",()=>{
  it("translation mode retains executable source and segments",()=>{const source='name="夏树"\n「你好。」\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"translation",minAutoConfidence:.2});expect(pkg.segments.length).toBeGreaterThan(0);expect(pkg.sourceText).toBe(source);expect(pkg.stats.segments).toBeGreaterThan(0);expect(pkg.translationUnits.length).toBeGreaterThan(0);});
  it("summary mode retains counts but drops restoration payload",()=>{const source='name="夏树"\n「你好。」\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"summary",minAutoConfidence:.2});expect(pkg.stats.translationUnits).toBeGreaterThan(0);expect(pkg.translationUnits).toHaveLength(0);expect(pkg.protectedText).toBe("");});
  it("can cancel before processing",()=>{const controller=new AbortController();controller.abort();const source="你好。\n";expect(()=>screenDocument({text:source,metadata:detectMetadata(source)},{signal:controller.signal})).toThrow(/已取消/);});
  it("project analysis does not retain packages by default",async()=>{const {analyzeProject}=await import("../src/project.js");const text="你好。\n";const result=analyzeProject([{id:"a",document:{text,metadata:detectMetadata(text)}}]);expect(Object.keys(result.packages)).toHaveLength(0);});
});

describe("compact tokens and async adapter",()=>{
  it("tokens store offsets instead of raw substrings",()=>{const source='name="夏树"\n';const tokens=lexLosslessly(source,true);expect(tokens.every(x=>!("raw" in x))).toBe(true);expect(tokens.map(x=>tokenText(source,x)).join("")).toBe(source);});
  it("supports an async entrypoint",async()=>{const {screenDocumentAsync}=await import("../src/async.js");const source="你好。\n";const pkg=await screenDocumentAsync({text:source,metadata:detectMetadata(source)},{outputMode:"summary"});expect(pkg.stats.segments).toBeGreaterThan(0);});
  it("worker protocol returns serializable success",async()=>{const {installScreeningWorker}=await import("../src/async.js");let handler:((event:MessageEvent<any>)=>void)|null=null;let result:any;const scope={get onmessage(){return handler;},set onmessage(v){handler=v;},postMessage(v:any){result=v;}};installScreeningWorker(scope);const source="你好。\n";handler!({data:{id:"1",document:{text:source,metadata:detectMetadata(source)},options:{outputMode:"summary"}}} as MessageEvent);expect(result.ok).toBe(true);expect(result.id).toBe("1");});
});

describe("unicode whitespace regression",()=>{
  it("advances across ideographic spaces without an infinite loop",()=>{const source="お～い♪　悠真クンっ\n";const tokens=lexLosslessly(source,true);expect(tokens.map(x=>tokenText(source,x)).join("")).toBe(source);expect(tokens.some(x=>x.kind==="whitespace"&&tokenText(source,x)==="　")).toBe(true);});

  it("screens the reported mixed script structure",()=>{const source=';※■５月２６日（日）\n#fade_in 500\n#set FDATE,26\n@initscene\n<br>\n*label0|\n#date date,3,1,#ff0000\n#say 日耀日(星期日)\n[――]日曜日の昼下がり。\ntextbox ansi101,name\n#say 杏,「お～い♪　悠真クンっ」\n*#chara 1,ansi302,pos=42,0,105opacity=0\n#say 悠真,「はい、その後はお茶して、\\nぶらぶらと歩きます」\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic",verifyInvariants:true,minAutoConfidence:.2});expect(pkg.stats.segments).toBeGreaterThan(0);expect(pkg.diagnostics.every(x=>!x.includes("未閉合"))).toBe(true);});
});

describe("real script structure refinements",()=>{
  it("extracts #say speaker and dialogue separately",()=>{const source='#say 杏,「こんにちは」\n#say 悠真,「はい」\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic",minAutoConfidence:.2});expect(pkg.translationUnits.some(x=>x.source==="杏"&&x.role==="SPEAKER")).toBe(true);expect(pkg.translationUnits.some(x=>x.source==="悠真"&&x.role==="SPEAKER")).toBe(true);expect(pkg.translationUnits.some(x=>x.source==="こんにちは"&&x.role==="DIALOGUE")).toBe(true);});
  it("protects combined commands and labels",()=>{const source='*#chara 1,ansi302,pos=42,0,10\n*label0|\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic",minAutoConfidence:.2});expect(Object.values(pkg.placeholders).some(x=>x.raw==="*#chara")).toBe(true);expect(Object.values(pkg.placeholders).some(x=>x.raw==="*label0|")).toBe(true);});
  it("discovers repeated bare commands",()=>{const source='textbox ansi101,name\n本文です。\ntextbox message,name\n次の本文です。\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"summary"});expect(pkg.discoveredProfile.rules.some(x=>x.token==="textbox"&&x.evidenceCount===2)).toBe(true);});
  it("promotes narration continuation lines",()=>{const source='聞こえてきた声に振り向くと、\n私服姿の先輩が駆け寄ってくるところだった。\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic",minAutoConfidence:.2});expect(pkg.translationUnits.some(x=>x.source.includes("振り向くと"))).toBe(true);});
});

describe("command parameter and dialogue containers",()=>{
  it("protects ordinary command parameters",()=>{const source='#vo an11615\n#bg bg20a1,map019,800\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic",minAutoConfidence:.2});expect(pkg.stats.labelCounts.UNKNOWN).toBe(0);expect(Object.values(pkg.placeholders).some(x=>x.kind==="parameter"&&x.raw.includes("an11615"))).toBe(true);});
  it("protects enabled bare-command parameters",()=>{const source='textbox ansi101,name\n';const profile={version:1 as const,rules:[{kind:"command-prefix" as const,token:"textbox",evidenceCount:2,confidence:.9,status:"ENABLED" as const,samples:[]}]};const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic",projectProfile:profile});expect(pkg.stats.labelCounts.UNKNOWN).toBe(0);expect(Object.values(pkg.placeholders).some(x=>x.kind==="parameter")).toBe(true);});
  it("keeps both sides of a literal newline escape inside dialogue",()=>{const source='#say 悠真,「はい、その後はお茶して、\\nぶらぶらと歩きます」\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic",minAutoConfidence:.2});const dialogue=pkg.translationUnits.filter(x=>x.role==="DIALOGUE").map(x=>x.source);expect(dialogue).toContain("はい、その後はお茶して、");expect(dialogue).toContain("ぶらぶらと歩きます");expect(Object.values(pkg.placeholders).some(x=>x.raw==="\\n")).toBe(true);});
});

describe("declarative knowledge catalog",()=>{
  it("selects known language packs by extension",async()=>{const {selectKnowledgePacks}=await import("../src/knowledge.js");expect(selectKnowledgePacks("script.rpy").selectedPackIds).toContain("renpy");expect(selectKnowledgePacks("main.py").selectedPackIds).toContain("python");expect(selectKnowledgePacks("scene.ks").selectedPackIds).toContain("kirikiri-kag");});
  it("does not select packs without an extension hint",async()=>{const {selectKnowledgePacks}=await import("../src/knowledge.js");expect(selectKnowledgePacks(undefined).selectedPackIds).toHaveLength(0);});
  it("records explicit knowledge selection without executing arbitrary patterns",()=>{const source="label start:\n    \"Hello\"\n";const pkg=screenDocument({text:source,metadata:detectMetadata(source),sourceName:"script.rpy"},{enabledKnowledgePackIds:["renpy"],outputMode:"summary"});expect(pkg.knowledgeSelection.selectedPackIds).toEqual(["renpy"]);});
});

describe("knowledge pack executor",()=>{
  it("executes a declarative speaker-dialogue template",()=>{const source='#say 杏,「こんにちは\\n世界」\n#say 悠真,「はい」\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source),sourceName:"scene.txt"},{outputMode:"diagnostic",minAutoConfidence:.2});expect(pkg.translationUnits.some(x=>x.source==="杏"&&x.role==="SPEAKER")).toBe(true);expect(pkg.translationUnits.filter(x=>x.role==="DIALOGUE").map(x=>x.source)).toEqual(expect.arrayContaining(["こんにちは","世界","はい"]));expect(pkg.knowledgeEvidence.some(x=>x.includes("speaker-dialogue"))).toBe(true);});
  it("executes protect-rest templates without core command names",()=>{const source='#vo voice001\n#bg scene01,fade,800\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source),sourceName:"scene.txt"},{outputMode:"diagnostic"});expect(pkg.stats.labelCounts.UNKNOWN).toBe(0);expect(pkg.knowledgeEvidence.some(x=>x.includes("#vo:protect-rest"))).toBe(true);});
  it("infers a pack only after repeated template evidence",()=>{const source='#vo a\n#vo b\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"summary"});expect(pkg.knowledgeSelection.selectedPackIds).toContain("vn-generic");});
});

describe("template discovery",()=>{
  it("discovers repeated command shapes and suggests slots",async()=>{const {discoverCommandTemplates}=await import("../src/template-discovery.js");const source='#say 杏,「こんにちは」\n#say 悠真,「はい」\n#say 杏,「またね」\n';const report=discoverCommandTemplates(source);const template=report.templates.find(x=>x.token==="#say");expect(template?.evidenceCount).toBe(3);expect(template?.slots[0]?.suggestedRole).toBe("SPEAKER");expect(template?.slots[1]?.suggestedRole).toBe("TEXT");});
  it("suggests protected roles for numeric and identifier slots",async()=>{const {discoverCommandTemplates}=await import("../src/template-discovery.js");const report=discoverCommandTemplates('#asset bg001,800\n#asset bg002,500\n');const template=report.templates[0]!;expect(template.slots.map(x=>x.suggestedRole)).toEqual(["PROTECTED","PROTECTED"]);});
  it("includes discovery report in screening output",()=>{const source='#asset bg001,800\n#asset bg002,500\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"summary"});expect(pkg.templateDiscovery.templates.some(x=>x.token==="#asset")).toBe(true);});
});

describe("template review and export",()=>{
  it("exports only reviewed templates to a project pack",async()=>{const {discoverCommandTemplates,reviewDiscoveredTemplates}=await import("../src/index.js");const report=discoverCommandTemplates('#say 杏,「こんにちは」\n#say 悠真,「はい」\n#asset bg1,800\n#asset bg2,500\n');const reviewed=reviewDiscoveredTemplates(report.templates,[{token:"#say",status:"ENABLED"},{token:"#asset",status:"REJECTED"}],"project-demo",["txt"]);expect(reviewed.pack.commandTemplates?.some(x=>x.token==="#say"&&x.kind==="speaker-dialogue")).toBe(true);expect(reviewed.rejected).toContain("#asset");});
  it("reports conflicts with existing packs",async()=>{const {findTemplateConflicts,BUILTIN_KNOWLEDGE_CATALOG}=await import("../src/index.js");const pack={id:"project-x",family:"scenario" as const,extensions:["txt"],notes:"x",commandTemplates:[{kind:"protect-rest" as const,token:"#say"}]};expect(findTemplateConflicts(pack,BUILTIN_KNOWLEDGE_CATALOG).some(x=>x.includes("#say"))).toBe(true);});
  it("previews translation and unknown impact",async()=>{const {previewTemplateImpact}=await import("../src/index.js");const source='#talk alice,「こんにちは」\n#talk bob,「はい」\n';const pack={id:"project-preview",family:"scenario" as const,extensions:[],notes:"x",commandTemplates:[{kind:"speaker-dialogue" as const,token:"#talk",separator:",",open:"「",close:"」"}]};const impact=previewTemplateImpact({text:source,metadata:detectMetadata(source)},pack,{minAutoConfidence:.2});expect(impact.delta.unknown).toBeLessThan(0);expect(impact.delta.translationUnits).toBeGreaterThanOrEqual(0);expect(impact.changed.length).toBeGreaterThan(0);});
});

describe("project template versioning and drift",()=>{
  it("merges evidence across files without letting one file dominate",async()=>{const {discoverProjectTemplates}=await import("../src/index.js");const a='#say 杏,「一」\n#say 杏,「二」\n'.repeat(20);const b='#say 悠真,「三」\n#say 悠真,「四」\n';const report=discoverProjectTemplates([{id:"a",document:{text:a,metadata:detectMetadata(a)}},{id:"b",document:{text:b,metadata:detectMetadata(b)}}]);const say=report.templates.find(x=>x.token==="#say")!;expect(say.fileCount).toBe(2);expect(say.fileCoverage).toBe(1);expect(say.slots[0]?.suggestedRole).toBe("SPEAKER");});
  it("versions and verifies a project pack",async()=>{const {versionKnowledgePack,verifyVersionedKnowledgePack}=await import("../src/index.js");const pack={id:"project-v",family:"scenario" as const,extensions:["txt"],notes:"x",commandTemplates:[{kind:"protect-rest" as const,token:"#asset"}]};const versioned=versionKnowledgePack(pack,1,"2 files","2026-11-03T00:00:00.000Z");expect(verifyVersionedKnowledgePack(versioned)).toBe(true);expect(verifyVersionedKnowledgePack({...versioned,notes:"changed"})).toBe(false);});
  it("detects stable, weakened, drifted and missing templates",async()=>{const {discoverProjectTemplates,versionKnowledgePack,evaluateTemplateDrift}=await import("../src/index.js");const pack=versionKnowledgePack({id:"project-drift",family:"scenario",extensions:["txt"],notes:"x",commandTemplates:[{kind:"speaker-dialogue",token:"#say",separator:",",open:"「",close:"」"},{kind:"protect-rest",token:"#missing"}]},1,"baseline","2026-11-03T00:00:00.000Z");const text='#say 杏,「一」\n#say 悠真,「二」\n';const discovery=discoverProjectTemplates([{id:"a",document:{text,metadata:detectMetadata(text)}}]);const drift=evaluateTemplateDrift(pack,discovery);expect(drift.items.find(x=>x.token==="#say")?.status).toBe("STABLE");expect(drift.items.find(x=>x.token==="#missing")?.status).toBe("MISSING");});
});

describe("safe loading and unified review queue",()=>{
  it("rejects duplicate and prefix-overlapping templates",async()=>{const {validateKnowledgePackStrict}=await import("../src/index.js");const duplicate={id:"project-safe",family:"scenario" as const,extensions:["txt"],notes:"x",commandTemplates:[{kind:"protect-rest" as const,token:"#bg"},{kind:"protect-rest" as const,token:"#bg"},{kind:"protect-rest" as const,token:"#bgm"}]};const errors=validateKnowledgePackStrict(duplicate);expect(errors.some(x=>x.includes("重复"))).toBe(true);expect(errors.some(x=>x.includes("前缀重叠"))).toBe(true);});
  it("strictly loads only intact versioned packs",async()=>{const {versionKnowledgePack,loadVersionedKnowledgePack}=await import("../src/index.js");const pack=versionKnowledgePack({id:"project-safe",family:"scenario",extensions:["txt"],notes:"x",commandTemplates:[{kind:"protect-rest",token:"#asset"}]},1,"one file","2026-11-03T00:00:00.000Z");expect(loadVersionedKnowledgePack(pack).id).toBe("project-safe");expect(()=>loadVersionedKnowledgePack({...pack,notes:"tampered"})).toThrow(/哈希/);});
  it("pauses drifted and missing templates under safety policy",async()=>{const {versionKnowledgePack,applySafetyPolicy}=await import("../src/index.js");const pack=versionKnowledgePack({id:"project-policy",family:"scenario",extensions:["txt"],notes:"x",commandTemplates:[{kind:"protect-rest",token:"#stable"},{kind:"protect-rest",token:"#drift"}]},1,"x","2026-11-03T00:00:00.000Z");const drift={version:1 as const,packId:pack.id,packRevision:1,items:[{token:"#stable",status:"STABLE" as const,reason:"ok"},{token:"#drift",status:"DRIFTED" as const,reason:"changed"}],summary:{stable:1,weakened:0,drifted:1,missing:0}};expect(applySafetyPolicy(pack,drift).commandTemplates?.map(x=>x.token)).toEqual(["#stable"]);});
  it("builds a risk-sorted review queue",async()=>{const {discoverProjectTemplates,buildReviewQueue,BUILTIN_KNOWLEDGE_CATALOG}=await import("../src/index.js");const text='#say 杏,「一」\n#say 悠真,「二」\n';const docs=[{id:"a",document:{text,metadata:detectMetadata(text)}}];const discovery=discoverProjectTemplates(docs);const queue=buildReviewQueue(docs,discovery,BUILTIN_KNOWLEDGE_CATALOG,undefined,{minAutoConfidence:.2});expect(queue.items.length).toBeGreaterThan(0);expect(queue.items[0]?.actions).toContain("VIEW_IMPACT");expect(queue.summary.high+queue.summary.medium+queue.summary.low).toBe(queue.items.length);});
});

describe("decision persistence and project lifecycle",()=>{
  it("invalidates decisions when project content changes",async()=>{const {projectContentHash,createDecisionLog,recordReviewDecision,decisionsForProject}=await import("../src/index.js");const a='x';const b='y';const hashA=projectContentHash([{id:"a",document:{text:a,metadata:detectMetadata(a)}}]);const hashB=projectContentHash([{id:"a",document:{text:b,metadata:detectMetadata(b)}}]);const item={id:"candidate:#x",kind:"CANDIDATE" as const,token:"#x",status:"DISCOVERED",reason:"x",risk:"LOW" as const,actions:["ACCEPT" as const]};const log=recordReviewDecision(createDecisionLog(hashA),item,"ACCEPT","tester","verified","2026-11-03T00:00:00.000Z");expect(decisionsForProject(log,hashA).valid).toHaveLength(1);expect(decisionsForProject(log,hashB).stale).toHaveLength(1);});
  it("derives blocked, needs-review and ready states",async()=>{const {deriveProjectLifecycle}=await import("../src/index.js");const high={id:"drift:#x",kind:"DRIFT" as const,token:"#x",status:"DRIFTED",reason:"x",risk:"HIGH" as const,actions:["PAUSE" as const]};expect(deriveProjectLifecycle({version:1,items:[high],summary:{high:1,medium:0,low:0}})).toBe("BLOCKED");const decided={...high,decision:{itemId:high.id,token:high.token,kind:high.kind,action:"PAUSE" as const,actor:"t",reason:"x",decidedAt:"2026-11-03T00:00:00.000Z",projectHash:"h"}};expect(deriveProjectLifecycle({version:1,items:[decided],summary:{high:1,medium:0,low:0}})).toBe("READY");expect(deriveProjectLifecycle({version:1,items:[],summary:{high:0,medium:0,low:0}},false)).toBe("UNSCANNED");});
  it("diffs and rolls back pack revisions",async()=>{const {versionKnowledgePack,diffKnowledgePacks,rollbackKnowledgePack}=await import("../src/index.js");const base={id:"project-history",family:"scenario" as const,extensions:["txt"],notes:"x",commandTemplates:[{kind:"protect-rest" as const,token:"#a"}]};const r1=versionKnowledgePack(base,1,"v1","2026-11-03T00:00:00.000Z");const r2=versionKnowledgePack({...base,commandTemplates:[{kind:"speaker-dialogue" as const,token:"#a",separator:",",open:"「",close:"」"},{kind:"protect-rest" as const,token:"#b"}]},2,"v2","2026-11-03T01:00:00.000Z");const diff=diffKnowledgePacks(r1,r2);expect(diff.added).toEqual(["#b"]);expect(diff.changed).toEqual(["#a"]);expect(rollbackKnowledgePack([r1,r2],1).revision).toBe(1);});
});

describe("incremental project analysis",()=>{
  it("reuses unchanged files and reanalyzes only added or changed files",async()=>{const {buildFileTemplateSnapshots,analyzeProjectIncrementally}=await import("../src/index.js");const a='#say 杏,「一」\n#say 杏,「二」\n';const b='#asset bg1,800\n#asset bg2,500\n';const previous=buildFileTemplateSnapshots([{id:"a",document:{text:a,metadata:detectMetadata(a)}},{id:"b",document:{text:b,metadata:detectMetadata(b)}}]);const b2='#asset bg3,800\n#asset bg4,500\n';const c='#new x\n#new y\n';const result=analyzeProjectIncrementally(previous,[{id:"a",document:{text:a,metadata:detectMetadata(a)}},{id:"b",document:{text:b2,metadata:detectMetadata(b2)}},{id:"c",document:{text:c,metadata:detectMetadata(c)}}]);expect(result.files.unchanged).toEqual(["a"]);expect(result.files.changed).toEqual(["b"]);expect(result.files.added).toEqual(["c"]);expect(result.reusedFiles).toBe(1);expect(result.reanalyzedFiles).toBe(2);});
  it("builds token-to-file reverse index and affected token set",async()=>{const {buildFileTemplateSnapshots,analyzeProjectIncrementally}=await import("../src/index.js");const a='#say 杏,「一」\n#say 杏,「二」\n';const previous=buildFileTemplateSnapshots([{id:"a",document:{text:a,metadata:detectMetadata(a)}}]);const changed='#asset bg1,800\n#asset bg2,500\n';const result=analyzeProjectIncrementally(previous,[{id:"a",document:{text:changed,metadata:detectMetadata(changed)}}]);expect(result.affectedTokens).toEqual(expect.arrayContaining(["#say","#asset"]));expect(result.reverseIndex["#asset"]).toEqual(["a"]);});
  it("preserves decisions only for unaffected review items",async()=>{const {updateReviewQueueIncrementally}=await import("../src/index.js");const decision={itemId:"candidate:#keep",token:"#keep",kind:"CANDIDATE" as const,action:"ACCEPT" as const,actor:"t",reason:"ok",decidedAt:"2026-11-03T00:00:00.000Z",projectHash:"h"};const old={version:1 as const,items:[{id:"candidate:#keep",kind:"CANDIDATE" as const,token:"#keep",status:"DISCOVERED",reason:"x",risk:"LOW" as const,actions:["ACCEPT" as const],decision},{id:"candidate:#change",kind:"CANDIDATE" as const,token:"#change",status:"DISCOVERED",reason:"x",risk:"LOW" as const,actions:["ACCEPT" as const],decision:{...decision,itemId:"candidate:#change",token:"#change"}}],summary:{high:0,medium:0,low:2}};const next={...old,items:old.items.map(({decision:_decision,...item})=>item)};const updated=updateReviewQueueIncrementally(old,next,["#change"]);expect(updated.items.find(x=>x.token==="#keep")?.decision).toBeDefined();expect(updated.items.find(x=>x.token==="#change")?.decision).toBeUndefined();});
});

describe("unknown manual review",()=>{
  it("emits full unknown items and normalized clusters",()=>{const source=';※■5月26日（日）\n;※■5月27日（月）\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic"});expect(pkg.unknownReview.items).toHaveLength(2);expect(pkg.unknownReview.clusters[0]?.count).toBe(2);expect(pkg.unknownReview.clusters[0]?.shape).toContain("{DATE}");});
  it("applies an exact-text override as UI text",()=>{const source=';※■5月26日（日）\n';const rule={id:"scene-date",scope:"EXACT_TEXT" as const,action:"TRANSLATE_UI" as const,status:"ENABLED" as const,actor:"tester",reason:"scene date title",projectHash:"h",exactText:';※■5月26日（日）'};const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic",unknownOverrideRules:[rule],minAutoConfidence:.2});expect(pkg.translationUnits.some(x=>x.source===rule.exactText&&x.role==="UI")).toBe(true);expect(pkg.appliedUnknownRuleIds).toEqual(["scene-date"]);});
  it("applies a normalized-shape override to a cluster",()=>{const source=';※■5月26日（日）\n;※■5月27日（月）\n';const shape=';※■{DATE}（{WEEKDAY}）';const rule={id:"scene-date-shape",scope:"NORMALIZED_SHAPE" as const,action:"PROTECT" as const,status:"ENABLED" as const,actor:"tester",reason:"control title",projectHash:"h",shape};const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic",unknownOverrideRules:[rule]});expect(pkg.stats.labelCounts.UNKNOWN).toBe(0);expect(pkg.appliedUnknownRuleIds).toContain("scene-date-shape");});
  it("previews unknown override impact without mutating source segments",async()=>{const {previewUnknownOverrides,checksum}=await import("../src/index.js");const source='特殊項目\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic"});const item=pkg.unknownReview.items[0]!;const rule={id:"single-item",scope:"SEGMENT" as const,action:"ENTITY_TERM" as const,status:"ENABLED" as const,actor:"tester",reason:"term",projectHash:"h",documentId:"single.txt",sourceTextHash:checksum(source),start:item.start,end:item.end};const impact=previewUnknownOverrides(source,pkg.segments,[rule],"single.txt",checksum(source));expect(impact.deltaUnknown).toBe(-1);expect(impact.changed[0]?.role).toBe("TERM");expect(pkg.segments.find(x=>x.id===item.segmentId)?.classification?.label).toBe("UNKNOWN");});
});

describe("unknown review queue integration",()=>{
  it("adds unknown item and cluster entries to a mergeable queue",async()=>{const {buildUnknownReviewQueue,mergeReviewQueues}=await import("../src/index.js");const source=';※■5月26日（日）\n;※■6月2日（日）\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic"});const unknown=buildUnknownReviewQueue(source,pkg.segments,pkg.unknownReview,{projectHash:"h"});expect(unknown.items.filter(x=>x.kind==="UNKNOWN_ITEM")).toHaveLength(2);expect(unknown.items.filter(x=>x.kind==="UNKNOWN_CLUSTER")).toHaveLength(1);expect(mergeReviewQueues({version:1,items:[],summary:{high:0,medium:0,low:0}},unknown).items).toHaveLength(3);});
  it("converts an unknown cluster decision into a shape rule",async()=>{const {buildUnknownReviewQueue,unknownDecisionToRule}=await import("../src/index.js");const source=';※■5月26日（日）\n;※■6月2日（日）\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic"});const queue=buildUnknownReviewQueue(source,pkg.segments,pkg.unknownReview,{projectHash:"h"});const cluster=queue.items.find(x=>x.kind==="UNKNOWN_CLUSTER")!;const rule=unknownDecisionToRule(cluster,"TRANSLATE_UI","NORMALIZED_SHAPE","tester","date title","h","date-shape");expect(rule.shape).toContain("{DATE}");expect(rule.action).toBe("TRANSLATE_UI");});
  it("does not allow a cluster to generate a segment-scoped rule",async()=>{const {buildUnknownReviewQueue,unknownDecisionToRule}=await import("../src/index.js");const source=';※■5月26日（日）\n;※■6月2日（日）\n';const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic"});const cluster=buildUnknownReviewQueue(source,pkg.segments,pkg.unknownReview,{projectHash:"h"}).items.find(x=>x.kind==="UNKNOWN_CLUSTER")!;expect(()=>unknownDecisionToRule(cluster,"PROTECT","SEGMENT","tester","x","h","bad")).toThrow(/不能直接生成/);});
});

describe("P0 integration regressions",()=>{
  it("namespaces unknown review items by document",async()=>{
    const {buildUnknownReviewQueue,mergeReviewQueues}=await import("../src/index.js");
    const source="特殊項目\n";
    const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic"});
    const a=buildUnknownReviewQueue(source,pkg.segments,pkg.unknownReview,{projectHash:"h",documentId:"a.ks"});
    const b=buildUnknownReviewQueue(source,pkg.segments,pkg.unknownReview,{projectHash:"h",documentId:"b.ks"});
    const merged=mergeReviewQueues(a,b);
    expect(merged.items.filter(x=>x.kind==="UNKNOWN_ITEM")).toHaveLength(2);
    expect(new Set(merged.items.map(x=>x.id)).size).toBe(merged.items.length);
  });
  it("promotes project templates through an exported core API",async()=>{
    const {discoverProjectTemplates,promoteProjectTemplates,verifyVersionedKnowledgePack}=await import("../src/index.js");
    const source='#say 杏,「一」\n#say 悠真,「二」\n';
    const discovery=discoverProjectTemplates([{id:"a",document:{text:source,metadata:detectMetadata(source)}}]);
    const pack=promoteProjectTemplates(discovery,"project-knowledge",1,"1.0.0","2026-11-04T00:00:00.000Z");
    expect(pack.commandTemplates?.some(x=>x.token==="#say"&&x.kind==="speaker-dialogue")).toBe(true);
    expect(verifyVersionedKnowledgePack(pack)).toBe(true);
  });
});

describe("entity candidates and manual command structures",()=>{
  it("collects speaker entities and links an existing glossary entry",async()=>{
    const {buildEntityCandidateReport}=await import("../src/index.js");
    const text='#say 杏,「一」\n#say 杏,「二」\n';
    const document={text,metadata:detectMetadata(text)};
    const pkg=screenDocument(document,{outputMode:"diagnostic"});
    const report=buildEntityCandidateReport([{id:"scene.ks",document}],{"scene.ks":pkg},[{id:"p1",source:"杏",target:"杏",kind:"PERSON"}]);
    expect(report.items[0]).toMatchObject({source:"杏",kind:"PERSON",count:2,status:"LINKED",glossaryEntryId:"p1"});
  });
  it("recognizes a one-character speaker when dialogue starts on the next line",()=>{
    const text='#say 杏,\n「えぇ、悠真クンも？\n　んーと、次にやってもらうことは……」\n';
    const document={text,metadata:detectMetadata(text),sourceName:"scene.txt"};
    const pkg=screenDocument(document,{outputMode:"diagnostic"});
    const speaker=pkg.segments.find(x=>x.raw==="杏");
    expect(speaker?.semanticHint).toBe("SPEAKER");
    expect(speaker?.classification?.label).toBe("ENTITY");
    expect(pkg.translationUnits.some(x=>x.source.includes("えぇ、悠真クンも？")&&x.source.includes("次にやってもらうこと"))).toBe(true);
  });
  it("protects structural continuation lines for scenario commands",()=>{
    const text='#custom file=bg01,\n  x=800,\n  y=600\n普通正文。\n';
    const document={text,metadata:detectMetadata(text),sourceName:"scene.txt"};
    const pkg=screenDocument(document,{outputMode:"diagnostic"});
    expect(pkg.unknownReview.items.some(x=>/x=800|y=600/u.test(x.raw))).toBe(false);
    expect(pkg.knowledgeEvidence.some(x=>x.includes("multiline-command:2"))).toBe(true);
    expect(pkg.segments.some(x=>x.raw.includes("普通正文")&&!x.hardSpan)).toBe(true);
  });
  it("does not join line-oriented programming scripts",()=>{
    const text='result = call(\n  first,\n  second\n)\n';
    const document={text,metadata:detectMetadata(text),sourceName:"module.py"};
    const pkg=screenDocument(document,{outputMode:"diagnostic"});
    expect(pkg.knowledgeEvidence.some(x=>x.includes("multiline-command"))).toBe(false);
  });
  it("does not swallow natural dialogue after an unknown scenario command",()=>{
    const text='#unknown 杏,\n「本文として残す」\n';
    const document={text,metadata:detectMetadata(text),sourceName:"scene.txt"};
    const pkg=screenDocument(document,{outputMode:"diagnostic"});
    expect(pkg.segments.some(x=>x.raw.includes("本文として残す")&&x.classification?.label==="TEXT")).toBe(true);
  });
  it("keeps same-line speaker-dialogue commands working",()=>{
    const text='#say 夕莉,「……みんなで？」\n';
    const document={text,metadata:detectMetadata(text),sourceName:"scene.txt"};
    const pkg=screenDocument(document,{outputMode:"diagnostic"});
    expect(pkg.segments.find(x=>x.raw==="夕莉")?.semanticHint).toBe("SPEAKER");
    expect(pkg.segments.find(x=>x.raw==="……みんなで？")?.classification?.label).toBe("TEXT");
  });
  it("keeps unmatched entities in the suspected table",async()=>{
    const {buildEntityCandidateReport}=await import("../src/index.js");
    const text='#say 悠真,「一」\n';const document={text,metadata:detectMetadata(text)};
    const pkg=screenDocument(document,{outputMode:"diagnostic"});
    const report=buildEntityCandidateReport([{id:"scene.ks",document}],{"scene.ks":pkg});
    expect(report.items[0]).toMatchObject({source:"悠真",kind:"PERSON",status:"SUSPECTED"});
    expect(report.summary.suspected).toBe(1);
  });
  it("validates manually defined command structures",async()=>{
    const {createManualCommandTemplate}=await import("../src/index.js");
    expect(createManualCommandTemplate({kind:"speaker-dialogue",token:"@talk",separator:":",open:"[",close:"]"})).toEqual({kind:"speaker-dialogue",token:"@talk",separator:":",open:"[",close:"]"});
    expect(()=>createManualCommandTemplate({kind:"protect-rest",token:"  "})).toThrow("指令标记不能为空");
  });
});

describe("term discovery and command impact",()=>{
  it("discovers repeated quoted terms from text units",async()=>{
    const {discoverTextTermCandidates}=await import("../src/index.js");const text='获得《星之钥》。\n需要《星之钥》才能开启。\n';const document={text,metadata:detectMetadata(text)};const pkg=screenDocument(document,{outputMode:"diagnostic"});const report=discoverTextTermCandidates([{id:"a.ks",document}],{"a.ks":pkg});expect(report.items[0]).toMatchObject({source:"星之钥",kind:"TERM",count:2,status:"SUSPECTED"});
  });
  it("previews a manual command structure before applying it",async()=>{
    const {createManualCommandTemplate,previewCommandStructureImpact}=await import("../src/index.js");const text='@talk 杏:[你好]\n';const document={text,metadata:detectMetadata(text),sourceName:"a.ks"};const impact=previewCommandStructureImpact([{id:"a.ks",document}],createManualCommandTemplate({kind:"speaker-dialogue",token:"@talk",separator:":",open:"[",close:"]"}));expect(impact.after.entities).toBeGreaterThan(impact.before.entities);expect(impact.affectedDocuments).toContain("a.ks");
  });
});

describe("entity candidate decisions",()=>{
  const candidate={id:"entity:person:杏",source:"杏",kind:"PERSON",count:2,documentCount:1,documents:["a.ks"],occurrences:[],status:"SUSPECTED"};
  it("can ignore a false positive",async()=>{const {applyEntityCandidateDecision}=await import("../src/index.js");const result=applyEntityCandidateDecision(candidate,{candidateId:candidate.id,action:"IGNORE",decidedAt:"2026-11-04T00:00:00Z"},[]);expect(result.ignoredCandidateIds).toContain(candidate.id);});
  it("can link a candidate as an alias",async()=>{const {applyEntityCandidateDecision}=await import("../src/index.js");const result=applyEntityCandidateDecision(candidate,{candidateId:candidate.id,action:"LINK_ALIAS",glossaryEntryId:"p1",decidedAt:"2026-11-04T00:00:00Z"},[{id:"p1",source:"杏子",kind:"PERSON",aliases:[]}]);expect(result.glossary[0]?.aliases).toContain("杏");});
});

describe("screening ruleset identity",()=>{
  it("is stable across object key order and changes with rules",async()=>{const {screeningRulesetHash}=await import("../src/index.js");const a=screeningRulesetHash({templates:[{token:"@talk",kind:"protect-rest"}],glossary:[{kind:"TERM",source:"星"}]});const b=screeningRulesetHash({glossary:[{source:"星",kind:"TERM"}],templates:[{kind:"protect-rest",token:"@talk"}]});const c=screeningRulesetHash({templates:[{token:"@voice",kind:"protect-rest"}],glossary:[{kind:"TERM",source:"星"}]});expect(a).toBe(b);expect(a).not.toBe(c);});
});

describe("screening run identity and decision migration",()=>{
  it("changes run identity when rules change",async()=>{const {screeningRunId}=await import("../src/index.js");expect(screeningRunId("p","r1","0.22.0")).not.toBe(screeningRunId("p","r2","0.22.0"));});
  it("migrates a decision by stable id and reports unmatched records",async()=>{const {createDecisionLog,migrateReviewDecisions,recordReviewDecision}=await import("../src/index.js");const item={id:"unknown-item:a.ks:S1",kind:"UNKNOWN_ITEM",token:"S1",status:"UNKNOWN",reason:"x",risk:"LOW",actions:["CLASSIFY_UNKNOWN","VIEW_IMPACT"],impact:{affectedFiles:["a.ks"],affectedItems:1}};const oldQueue={version:1,items:[item],summary:{high:0,medium:0,low:1}};const log=recordReviewDecision(createDecisionLog("p"),item,"CLASSIFY_UNKNOWN","tester","ok","2026-11-04T00:00:00Z");const migrated=migrateReviewDecisions(oldQueue,oldQueue,log,"p");expect(migrated.migrated).toBe(1);expect(migrated.stale).toHaveLength(0);});
});

describe("stable review source keys",()=>{
  it("adds document, source hash and offsets to unknown items",async()=>{const {buildUnknownReviewQueue}=await import("../src/index.js");const text="特殊項目\n";const pkg=screenDocument({text,metadata:detectMetadata(text)},{outputMode:"diagnostic"});const queue=buildUnknownReviewQueue(text,pkg.segments,pkg.unknownReview,{projectHash:"p",documentId:"a.ks"});const item=queue.items.find(x=>x.kind==="UNKNOWN_ITEM");expect(item?.sourceKey).toMatchObject({documentId:"a.ks",kind:"UNKNOWN_ITEM",start:0});expect(item?.sourceKey?.sourceTextHash).toHaveLength(16);});
  it("migrates a changed item id through an identical source key",async()=>{const {createDecisionLog,migrateReviewDecisions,recordReviewDecision}=await import("../src/index.js");const sourceKey={version:1,documentId:"a.ks",sourceTextHash:"12345678",kind:"UNKNOWN_ITEM",start:2,end:4,normalizedShape:"漢字"};const oldItem={id:"old",sourceKey,kind:"UNKNOWN_ITEM",token:"S1",status:"UNKNOWN",reason:"x",risk:"LOW",actions:["CLASSIFY_UNKNOWN","VIEW_IMPACT"],impact:{affectedFiles:["a.ks"],affectedItems:1}};const newItem={...oldItem,id:"new",token:"S9"};const oldQueue={version:1,items:[oldItem],summary:{high:0,medium:0,low:1}};const newQueue={version:1,items:[newItem],summary:{high:0,medium:0,low:1}};const log=recordReviewDecision(createDecisionLog("p"),oldItem,"CLASSIFY_UNKNOWN","tester","ok");const result=migrateReviewDecisions(oldQueue,newQueue,log,"p");expect(result.log.records[0]?.itemId).toBe("new");expect(result.stale).toHaveLength(0);});
});

describe("stale review decision resolution",()=>{
  const record={itemId:"old",token:"S1",kind:"UNKNOWN_ITEM",action:"CLASSIFY_UNKNOWN",actor:"tester",reason:"ok",decidedAt:"2026-11-04T00:00:00Z",projectHash:"p"};
  const target={id:"new",kind:"UNKNOWN_ITEM",token:"S9",status:"UNKNOWN",reason:"x",risk:"LOW",actions:["CLASSIFY_UNKNOWN","VIEW_IMPACT"],impact:{affectedFiles:["a.ks"],affectedItems:1}};
  it("can rebind a stale decision to a compatible target",async()=>{const {createDecisionLog,resolveStaleDecision}=await import("../src/index.js");const result=resolveStaleDecision(createDecisionLog("p"),[record],record,"REBIND",target);expect(result.log.records[0]?.itemId).toBe("new");expect(result.stale).toHaveLength(0);expect(result.audit.action).toBe("REBIND");});
  it("rejects rebinding to an incompatible target",async()=>{const {createDecisionLog,resolveStaleDecision}=await import("../src/index.js");expect(()=>resolveStaleDecision(createDecisionLog("p"),[record],record,"REBIND",{...target,actions:["KEEP_UNKNOWN","VIEW_IMPACT"]})).toThrow("目标审核项不允许原决策动作");});
});

describe("template review source keys",()=>{
  it("adds versioned project source keys to template candidates, conflicts and drift",async()=>{const {buildReviewQueue}=await import("../src/index.js");const text='#foo a\n#foo b\n';const document={text,metadata:detectMetadata(text),sourceName:"a.ks"};const discovery={version:1,fileCount:1,templates:[{token:"#foo",evidenceCount:2,confidence:.9,status:"DISCOVERED",fileCount:1,fileCoverage:1,slots:[],samples:["#foo a"]}]};const queue=buildReviewQueue([{id:"a.ks",document}],discovery,{version:1,packs:[]});const item=queue.items.find(x=>x.kind==="CANDIDATE");expect(item?.sourceKey).toMatchObject({version:1,documentId:"*project*",kind:"CANDIDATE",normalizedShape:"#foo"});expect(item?.sourceKey?.sourceTextHash).toHaveLength(16);});
});

describe("screening confidence diagnostics",()=>{
  it("reports margin and ambiguity for every classified segment",()=>{
    const source='Alice「明日、屋上で待ってる。」\n';
    const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"diagnostic"});
    for(const segment of pkg.segments.filter(x=>x.classification)){
      expect(segment.classification?.margin).toBeTypeOf("number");
      expect(segment.classification?.ambiguity).toBeTypeOf("number");
      expect((segment.classification?.margin||0)+(segment.classification?.ambiguity||0)).toBeCloseTo(1,3);
    }
  });
});

describe("screening regression snapshots",()=>{
  it("detects translation sourceKey drift",async()=>{
    const {createScreeningSnapshot,diffScreeningSnapshots,assertNoSourceKeyDrift}=await import("../src/index.js");
    const before=createScreeningSnapshot(screenDocument({text:'「こんにちは。」\n',metadata:detectMetadata('「こんにちは。」\n')},{outputMode:"diagnostic"}));
    const after={...before,sourceKeys:[...before.sourceKeys,"new-key"]};
    const diff=diffScreeningSnapshots(before,after);
    expect(diff.hasSourceKeyDrift).toBe(true);
    expect(()=>assertNoSourceKeyDrift(diff)).toThrow(/sourceKey drift/);
  });
  it("reports stable snapshots without drift",async()=>{
    const {createScreeningSnapshot,diffScreeningSnapshots,assertNoSourceKeyDrift}=await import("../src/index.js");
    const text='@talk name="Alice" text="こんにちは。"\n';
    const first=createScreeningSnapshot(screenDocument({text,metadata:detectMetadata(text)},{outputMode:"diagnostic"}));
    const second=createScreeningSnapshot(screenDocument({text,metadata:detectMetadata(text)},{outputMode:"diagnostic"}));
    const diff=diffScreeningSnapshots(first,second);
    expect(diff.translationUnitDelta).toBe(0);
    expect(diff.hasSourceKeyDrift).toBe(false);
    expect(()=>assertNoSourceKeyDrift(diff)).not.toThrow();
  });
});

describe("UNKNOWN structural fingerprints",()=>{
  it("clusters commands with different values into one structural shape",async()=>{
    const {buildUnknownStructureFingerprint}=await import("../src/index.js");
    const a=buildUnknownStructureFingerprint('@custom name="Alice" file="voice/a001.ogg" count=12');
    const b=buildUnknownStructureFingerprint('@custom name="Bob" file="voice/b999.ogg" count=48');
    expect(a.shape).toBe(b.shape);
    expect(a.assignmentCount).toBe(3);
    expect(a.prefix).toBe("@custom");
  });
  it("keeps structurally different commands in separate shapes",async()=>{
    const {buildUnknownStructureFingerprint}=await import("../src/index.js");
    const a=buildUnknownStructureFingerprint('@custom name="Alice" count=12');
    const b=buildUnknownStructureFingerprint('@custom "Alice" 12');
    expect(a.shape).not.toBe(b.shape);
  });
  it("merges positional commands when only identifier parameters change",async()=>{
    const {buildUnknownStructureFingerprint,buildUnknownReviewReport}=await import("../src/index.js");
    const a=buildUnknownStructureFingerprint("*,map504b,800");
    const b=buildUnknownStructureFingerprint("*,map010,800");
    expect(a.shape).toBe("*,{IDENT},{NUMBER}");
    expect(a.shape).toBe(b.shape);
    const raws=["*,map504b,800","*,map010,800"];
    let offset=0;const segments=raws.map((raw,index)=>{const start=offset;offset+=raw.length+1;return {id:`P${index+1}`,start,end:start+raw.length,raw,classification:{label:"UNKNOWN",scores:{PROTECTED:0,ENTITY:0,TEXT:0,UNKNOWN:100},confidence:1,margin:1,ambiguity:0,reviewRecommended:true,reasons:["test"],policy:"KEEP"}} as any;});
    const report=buildUnknownReviewReport(raws.join("\n"),segments,20);
    expect(report.clusters).toHaveLength(1);
    expect(report.clusters[0]?.count).toBe(2);
  });
});

describe("rule conflict publication gate",()=>{
  it("blocks conflicting actions for the same UNKNOWN selector",async()=>{
    const {detectRuleConflicts,assertRulesPublishable}=await import("../src/index.js");
    const base={scope:"NORMALIZED_SHAPE" as const,status:"ENABLED" as const,actor:"tester",reason:"test",projectHash:"p",shape:"{PREFIX} value={STRING}"};
    const report=detectRuleConflicts([], [{...base,id:"rule-a",action:"PROTECT"},{...base,id:"rule-b",action:"TRANSLATE_UI"}]);
    expect(report.publishable).toBe(false);expect(report.blockers).toBe(1);
    expect(()=>assertRulesPublishable(report)).toThrow(/发布被阻止/);
  });
  it("warns but allows duplicate equivalent rules",async()=>{
    const {detectRuleConflicts,assertRulesPublishable}=await import("../src/index.js");
    const base={scope:"EXACT_TEXT" as const,status:"ENABLED" as const,actor:"tester",reason:"test",projectHash:"p",exactText:"literal",action:"PROTECT" as const};
    const report=detectRuleConflicts([], [{...base,id:"rule-a"},{...base,id:"rule-b"}]);
    expect(report.publishable).toBe(true);expect(report.warnings).toBe(1);
    expect(()=>assertRulesPublishable(report)).not.toThrow();
  });
});

describe("rule conflicts in review queue",()=>{
  it("maps blockers to high-risk conflict items and can disable losing rules",async()=>{
    const {detectRuleConflicts,buildRuleConflictReviewQueue,disableConflictingUnknownRules}=await import("../src/index.js");
    const base={scope:"NORMALIZED_SHAPE" as const,status:"ENABLED" as const,actor:"tester",reason:"test",projectHash:"p",shape:"shape"};
    const rules=[{...base,id:"keep",action:"PROTECT" as const},{...base,id:"disable",action:"TRANSLATE_UI" as const}];
    const report=detectRuleConflicts([],rules);const queue=buildRuleConflictReviewQueue(report);
    expect(queue.summary.high).toBe(1);expect(queue.items[0]?.kind).toBe("CONFLICT");
    const resolved=disableConflictingUnknownRules(rules,report,new Set(["keep"]));
    expect(resolved.find(x=>x.id==="keep")?.status).toBe("ENABLED");
    expect(resolved.find(x=>x.id==="disable")?.status).toBe("DISABLED");
    expect(detectRuleConflicts([],resolved).publishable).toBe(true);
  });
});

describe("atomic conflict resolution",()=>{
  it("commits a publishable resolution with audit metadata",async()=>{
    const {detectRuleConflicts,resolveUnknownRuleConflictsAtomic}=await import("../src/index.js");
    const base={scope:"NORMALIZED_SHAPE" as const,status:"ENABLED" as const,actor:"old",reason:"old",projectHash:"p",shape:"shape"};
    const rules=[{...base,id:"keep",action:"PROTECT" as const},{...base,id:"drop",action:"TRANSLATE_UI" as const}];
    const result=resolveUnknownRuleConflictsAtomic(rules,[],detectRuleConflicts([],rules),new Set(["keep"]),"reviewer","resolved","2026-11-05T00:00:00.000Z");
    expect(result.audit.committed).toBe(true);expect(result.audit.disabledRuleIds).toEqual(["drop"]);expect(result.report.publishable).toBe(true);
  });
  it("rolls back when selected keep rules still conflict",async()=>{
    const {detectRuleConflicts,resolveUnknownRuleConflictsAtomic}=await import("../src/index.js");
    const base={scope:"NORMALIZED_SHAPE" as const,status:"ENABLED" as const,actor:"old",reason:"old",projectHash:"p",shape:"shape"};
    const rules=[{...base,id:"one",action:"PROTECT" as const},{...base,id:"two",action:"TRANSLATE_UI" as const}];
    const result=resolveUnknownRuleConflictsAtomic(rules,[],detectRuleConflicts([],rules),new Set(["one","two"]),"reviewer","invalid selection");
    expect(result.audit.committed).toBe(false);expect(result.rules).toEqual(rules);expect(result.report.publishable).toBe(false);
  });
});

describe("natural-language quote boundary model",()=>{
  it("keeps an inline Japanese quote inside one narration unit",async()=>{
    const {decodeDocument,screenDocument}=await import("../src/index.js");
    const text="ポケットに忍ばせた『そいつ』を握りしめる。\n";
    const doc=decodeDocument(new TextEncoder().encode(text),"inline.ks");
    const result=screenDocument(doc,{outputMode:"diagnostic",protectUnknown:true});
    const units=result.translationUnits.filter(x=>x.label==="TEXT");
    expect(units.some(x=>x.source==="ポケットに忍ばせた『そいつ』を握りしめる。")) .toBe(true);
    expect(result.segments.filter(x=>x.raw.includes("そいつ")).length).toBe(1);
  });
  it("keeps nested Japanese dialogue semantically intact",async()=>{
    const {decodeDocument,screenDocument}=await import("../src/index.js");
    const text="「彼は『違う』と言った」\n";
    const doc=decodeDocument(new TextEncoder().encode(text),"nested.ks");
    const result=screenDocument(doc,{outputMode:"diagnostic",protectUnknown:true});
    expect(result.segments.filter(x=>/[彼違言]/u.test(x.raw)).length).toBe(1);
  });
  it("does not turn a command parameter into ordinary narration",async()=>{
    const {decodeDocument,screenDocument}=await import("../src/index.js");
    const text="@command text=『開始』\n";
    const doc=decodeDocument(new TextEncoder().encode(text),"command.ks");
    const result=screenDocument(doc,{outputMode:"diagnostic",protectUnknown:true});
    expect(result.translationUnits.some(x=>x.source.includes("@command"))).toBe(false);
  });
});


describe("default executable package contract",()=>{
  it("retains source text and segments needed by translation and review APIs",()=>{
    const source="text=\"你好，{name}。\"\n待审核短项\n";
    const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{namespaceSeed:"DEFAULT-CONTRACT",minAutoConfidence:.2});
    expect(pkg.sourceText).toBe(source);
    expect(pkg.segments.length).toBeGreaterThan(0);
    expect(pkg.translationUnits.length).toBeGreaterThan(0);
    const translations=pkg.translationUnits.map(unit=>({unitId:unit.id,text:unit.source}));
    expect(applyTranslations(pkg,translations).ok).toBe(true);
  });
  it("strips executable data only in summary mode",()=>{
    const source="これは十分に長い自然言語の文章です。\n";
    const pkg=screenDocument({text:source,metadata:detectMetadata(source)},{outputMode:"summary"});
    expect(pkg.sourceText).toBe("");
    expect(pkg.segments).toEqual([]);
    expect(pkg.translationUnits).toEqual([]);
  });
});

describe("text-anchor project grammar learning",()=>{
  it("creates read-only anchors with evidence lineage and context fingerprints",async()=>{
    const {discoverAnchorLearning}=await import("../src/index.js");
    const text='#say 杏,\n「今日は晴れです。」\n';
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});
    const report=discoverAnchorLearning(text,pkg.segments,"scene.txt");
    expect(report.mode).toBe("READ_ONLY");
    expect(report.anchors.some(x=>x.raw.includes("今日は晴れ")&&x.evidence.rootEvidenceIds.length>0)).toBe(true);
    expect(report.anchors.every(x=>x.context.fingerprint.strict&&x.context.fingerprint.structural&&x.context.fingerprint.semantic)).toBe(true);
  });
  it("promotes repeated independent text contexts but never auto-activates",async()=>{
    const {discoverAnchorLearning}=await import("../src/index.js");
    const text='#say 杏,「今日は晴れです。」\n#say 夕莉,「明日は雨です。」\n';
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});
    const report=discoverAnchorLearning(text,pkg.segments,"scene.txt");
    const candidate=report.candidates.find(x=>x.commandToken==="#say");
    expect(candidate?.support.independentPositiveCount).toBeGreaterThanOrEqual(2);
    expect(candidate?.support.distinctTextValues).toBeGreaterThanOrEqual(2);
    expect(candidate?.score.canAutoActivate).toBe(false);
  });
  it("keeps path-like values out of text anchors",async()=>{
    const {discoverAnchorLearning}=await import("../src/index.js");
    const text='#image "bg/title.png"\n本文です。\n';
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});
    const report=discoverAnchorLearning(text,pkg.segments,"scene.txt");
    expect(report.anchors.some(x=>x.raw.includes("title.png"))).toBe(false);
  });
});

describe("text-anchor counterexample clustering",()=>{
  it("actively finds path counterexamples for a text-like command slot",async()=>{
    const {discoverAnchorLearning}=await import("../src/index.js");
    const text='#show 「開始遊戲」\n#show 「繼續遊戲」\n#show "button_start.png"\n';
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});
    const report=discoverAnchorLearning(text,pkg.segments,"scene.txt");
    const candidate=report.candidates.find(x=>x.commandToken==="#show");
    expect(candidate?.examples.negatives.some(x=>x.role==="PATH"&&x.raw==="button_start.png")).toBe(true);
    expect(candidate?.score.blockers).toContain("存在非正文硬反例");
    expect(candidate?.score.canSuggest).toBe(false);
  });
  it("marks overloaded slots when text and protected roles compete",async()=>{
    const {discoverAnchorLearning}=await import("../src/index.js");
    const text='#show 「開始遊戲」\n#show 「繼續遊戲」\n#show "button_start.png"\n#show "button_continue.png"\n';
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});
    const candidate=discoverAnchorLearning(text,pkg.segments,"scene.txt").candidates.find(x=>x.commandToken==="#show");
    expect(candidate?.roleEntropy).toBeGreaterThan(.75);
    expect(candidate?.overloaded).toBe(true);
    expect(candidate?.score.components.overloadPenalty).toBe(.4);
  });
  it("does not count scanned ambiguous examples as independent roots",async()=>{
    const {discoverAnchorLearning}=await import("../src/index.js");
    const text='#say 杏,「正文一。」\n#say 夕莉,"Probably text"\n';
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});
    const report=discoverAnchorLearning(text,pkg.segments,"scene.txt");
    expect(report.candidates.every(x=>x.examples.ambiguous.every(y=>y.rootEvidenceIds.length===0))).toBe(true);
  });
});

describe("text-anchor overload subcluster discovery",()=>{
  it("splits mixed text and path values into low-entropy subclusters",async()=>{
    const {discoverAnchorLearning}=await import("../src/index.js");
    const text='#show 「開始遊戲」\n#show 「繼續遊戲」\n#show "button_start.png"\n#show "button_continue.png"\n';
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});
    const candidate=discoverAnchorLearning(text,pkg.segments,"scene.txt").candidates.find(x=>x.commandToken==="#show");
    expect(candidate?.subclusters?.map(x=>x.role).sort()).toEqual(["PATH","TEXT"]);
    expect(candidate?.subclusters?.find(x=>x.role==="TEXT")).toMatchObject({support:2,entropy:0,publishable:true});
    expect(candidate?.subclusters?.find(x=>x.role==="PATH")).toMatchObject({support:2,entropy:0,publishable:true});
  });
  it("keeps one-off protected variants blocked",async()=>{
    const {discoverAnchorLearning}=await import("../src/index.js");
    const text='#show 「開始遊戲」\n#show 「繼續遊戲」\n#show "button_start.png"\n';
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});
    const path=discoverAnchorLearning(text,pkg.segments,"scene.txt").candidates.find(x=>x.commandToken==="#show")?.subclusters?.find(x=>x.role==="PATH");
    expect(path?.publishable).toBe(false);
    expect(path?.blockers).toContain("保护子簇至少需要 2 个一致样本");
  });
  it("does not publish ambiguous subclusters without independent roots",async()=>{
    const {discoverAnchorLearning}=await import("../src/index.js");
    const text='#say 杏,「正文一。」\n#say 夕莉,"Probably text"\n#say 真由,"Maybe text"\n';
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});
    const ambiguous=discoverAnchorLearning(text,pkg.segments,"scene.txt").candidates.find(x=>x.commandToken==="#say")?.subclusters?.find(x=>x.role==="AMBIGUOUS");
    if(ambiguous)expect(ambiguous.publishable).toBe(false);
  });
});

describe("text-anchor review queue and impact preview",()=>{
  it("creates separate review items for publishable text and path subclusters",async()=>{
    const {discoverAnchorLearning,buildAnchorReviewQueue}=await import("../src/index.js");
    const text='#show 「開始遊戲」\n#show 「繼續遊戲」\n#show "button_start.png"\n#show "button_continue.png"\n';
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});
    const queue=buildAnchorReviewQueue(discoverAnchorLearning(text,pkg.segments,"scene.txt").candidates);
    expect(queue.mode).toBe("READ_ONLY");
    expect(queue.summary.ready).toBe(2);
    expect(queue.items.find(x=>x.role==="TEXT")?.actions).toContain("APPROVE_TEXT");
    expect(queue.items.find(x=>x.role==="PATH")?.actions).toContain("APPROVE_PROTECTED");
  });
  it("keeps insufficient subclusters blocked and exposes safety gates",async()=>{
    const {discoverAnchorLearning,buildAnchorReviewQueue}=await import("../src/index.js");
    const text='#show 「開始遊戲」\n#show 「繼續遊戲」\n#show "button_start.png"\n';
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});
    const item=buildAnchorReviewQueue(discoverAnchorLearning(text,pkg.segments,"scene.txt").candidates).items.find(x=>x.role==="PATH");
    expect(item?.status).toBe("BLOCKED");
    expect(item?.actions).not.toContain("APPROVE_PROTECTED");
    expect(item?.impact.safety).toMatchObject({readOnly:true,sourceRoundTripRequired:true,structuralFingerprintRequired:true});
  });
  it("attaches the queue to diagnostic screening packages",()=>{
    const text='#show 「開始遊戲」\n#show 「繼續遊戲」\n#show "button_start.png"\n#show "button_continue.png"\n';
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});
    expect(pkg.anchorReviewQueue?.summary.ready).toBe(2);
  });
});

describe("text-anchor atomic promotion",()=>{
  it("commits reviewed TEXT and PROTECTED subclusters as versioned project knowledge",async()=>{
    const {promoteAnchorReviewItemsAtomic}=await import("../src/index.js");
    const text='#show 「開始遊戲」\n#show 「繼續遊戲」\n#show "button_start.png"\n#show "button_continue.png"\n';
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});
    const items=pkg.anchorReviewQueue!.items;const at="2026-11-16T13:45:00.000Z";
    const decisions=items.map(item=>({reviewItemId:item.id,action:item.role==="TEXT"?"APPROVE_TEXT" as const:"APPROVE_PROTECTED" as const,actor:"reviewer",reason:"已核对正反例和影响预演",decidedAt:at}));
    const result=promoteAnchorReviewItemsAtomic(undefined,items,decisions);
    expect(result.committed).toBe(true);expect(result.pack.revision).toBe(1);expect(result.pack.rules.map(x=>x.role).sort()).toEqual(["PROTECTED","TEXT"]);expect(result.audit.committed).toBe(true);
  });
  it("rolls back the whole transaction when one reviewed item is blocked",async()=>{
    const {promoteAnchorReviewItemsAtomic}=await import("../src/index.js");
    const text='#show 「開始遊戲」\n#show 「繼續遊戲」\n#show "button_start.png"\n';
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});const items=pkg.anchorReviewQueue!.items;const at="2026-11-16T13:46:00.000Z";
    const decisions=items.map(item=>({reviewItemId:item.id,action:item.role==="TEXT"?"APPROVE_TEXT" as const:"APPROVE_PROTECTED" as const,actor:"reviewer",reason:"批量审核",decidedAt:at}));
    const result=promoteAnchorReviewItemsAtomic(undefined,items,decisions);
    expect(result.committed).toBe(false);expect(result.pack.revision).toBe(0);expect(result.pack.rules).toEqual([]);expect(result.errors.some(x=>x.includes("尚未满足发布门槛"))).toBe(true);
  });
  it("rejects role/action mismatches",async()=>{
    const {promoteAnchorReviewItemsAtomic}=await import("../src/index.js");
    const text='#show 「開始遊戲」\n#show 「繼續遊戲」\n';
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});const item=pkg.anchorReviewQueue?.items.find(x=>x.role==="TEXT");
    if(!item)return;const result=promoteAnchorReviewItemsAtomic(undefined,[item],[{reviewItemId:item.id,action:"APPROVE_PROTECTED",actor:"reviewer",reason:"错误动作测试",decidedAt:"2026-11-16T13:47:00.000Z"}]);
    expect(result.committed).toBe(false);expect(result.errors.some(x=>x.includes("角色与审批动作不一致"))).toBe(true);
  });
});

describe("anchor knowledge shadow execution",()=>{
  function textRule(){return {id:"r-text",commandToken:"#choice",role:"TEXT" as const,valueShape:"{IDENT_ALPHA}",linePolicies:["INLINE" as const],status:"ENABLED" as const,source:{candidateId:"c",subclusterId:"s",reviewItemId:"q",actor:"reviewer",reason:"confirmed",approvedAt:"2026-11-16T14:10:00.000Z"},evidence:{support:3,exampleIds:["e1","e2","e3"],rootEvidenceIds:["root1","root2"]}};}
  it("runs learned knowledge in shadow mode without mutating baseline classifications",async()=>{
    const {previewAnchorKnowledgeShadow}=await import("../src/index.js");
    const text="#choice Start\n#choice Continue\n#choice Exit\n";const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});const before=pkg.segments.map(x=>x.classification?.label);
    const pack={version:1 as const,revision:1,id:"project-anchor-knowledge",createdAt:"2026-11-16T14:00:00.000Z",updatedAt:"2026-11-16T14:10:00.000Z",rules:[textRule()],audit:[]};const report=previewAnchorKnowledgeShadow(text,pkg.segments,pack);
    expect(report.mode).toBe("SHADOW");expect(report.summary.reviewReduction).toBeGreaterThanOrEqual(3);expect(report.activationEligible).toBe(true);expect(pkg.segments.map(x=>x.classification?.label)).toEqual(before);
  });
  it("requires at least three UNKNOWN reductions before activation",async()=>{
    const {previewAnchorKnowledgeShadow}=await import("../src/index.js");const text="#choice Start\n#choice Exit\n";const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});const pack={version:1 as const,revision:1,id:"project-anchor-knowledge",createdAt:"x",updatedAt:"x",rules:[textRule()],audit:[]};const report=previewAnchorKnowledgeShadow(text,pkg.segments,pack);
    expect(report.activationEligible).toBe(false);expect(report.blockers).toContain("至少需要减少 3 个 UNKNOWN 才能建议激活");
  });
  it("attaches shadow output when a knowledge pack is provided",()=>{
    const text="#choice Start\n#choice Continue\n#choice Exit\n";const pack={version:1 as const,revision:2,id:"project-anchor-knowledge",createdAt:"x",updatedAt:"x",rules:[textRule()],audit:[]};const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic",anchorKnowledgePack:pack});expect(pkg.anchorShadow?.mode).toBe("SHADOW");expect(pkg.anchorShadow?.packRevision).toBe(2);
  });
});

describe("anchor model activation and rollback",()=>{
  function fixture(){const text="#choice Start\n#choice Continue\n#choice Exit\n";const rule={id:"r-text",commandToken:"#choice",role:"TEXT" as const,valueShape:"{IDENT_ALPHA}",linePolicies:["INLINE" as const],status:"ENABLED" as const,source:{candidateId:"c",subclusterId:"s",reviewItemId:"q",actor:"reviewer",reason:"confirmed",approvedAt:"2026-11-16T14:10:00.000Z"},evidence:{support:3,exampleIds:["e1","e2","e3"],rootEvidenceIds:["root1","root2"]}};const pack={version:1 as const,revision:1,id:"project-anchor-knowledge",createdAt:"x",updatedAt:"x",rules:[rule],audit:[]};const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic",anchorKnowledgePack:pack});return {text,pack,pkg};}
  it("activates an eligible revision and applies its shadow changes to a cloned segment set",async()=>{const {activateAnchorKnowledgeRevision,applyActiveAnchorShadow}=await import("../src/index.js");const {pack,pkg}=fixture();const activated=activateAnchorKnowledgeRevision(undefined,pack,pkg.anchorShadow!,"reviewer","shadow gates passed","2026-11-16T14:20:00.000Z");expect(activated.committed).toBe(true);expect(activated.state.activeRevision).toBe(1);const applied=applyActiveAnchorShadow(pkg.segments,pkg.anchorShadow!,activated.state);expect(applied.filter(x=>["Start","Continue","Exit"].includes(x.raw.trim())&&x.classification?.label==="TEXT")).toHaveLength(3);expect(pkg.segments.some(x=>["Start","Continue","Exit"].includes(x.raw.trim())&&x.classification?.label==="TEXT")).toBe(false);});
  it("rejects activation when shadow gates fail",async()=>{const {activateAnchorKnowledgeRevision,previewAnchorKnowledgeShadow}=await import("../src/index.js");const {pack,pkg}=fixture();const weak=previewAnchorKnowledgeShadow("#choice Start\n",pkg.segments.slice(0,3),pack);const result=activateAnchorKnowledgeRevision(undefined,pack,weak,"reviewer","too little impact","2026-11-16T14:21:00.000Z");expect(result.committed).toBe(false);expect(result.state.activeRevision).toBeNull();});
  it("rolls back to no active revision without deleting revision history",async()=>{const {activateAnchorKnowledgeRevision,rollbackAnchorKnowledgeRevision}=await import("../src/index.js");const {pack,pkg}=fixture();const active=activateAnchorKnowledgeRevision(undefined,pack,pkg.anchorShadow!,"reviewer","activate","2026-11-16T14:22:00.000Z").state;const result=rollbackAnchorKnowledgeRevision(active,null,"reviewer","regression found","2026-11-16T14:23:00.000Z");expect(result.committed).toBe(true);expect(result.state.activeRevision).toBeNull();expect(result.state.history.map(x=>x.revision)).toEqual([1]);expect(result.audit.type).toBe("ROLLBACK");});
});

describe("active anchor package reconstruction",()=>{
  function fixture(){const text="#choice Start\n#choice Continue\n#choice Exit\n";const rule={id:"r-text",commandToken:"#choice",role:"TEXT" as const,valueShape:"{IDENT_ALPHA}",linePolicies:["INLINE" as const],status:"ENABLED" as const,source:{candidateId:"c",subclusterId:"s",reviewItemId:"q",actor:"reviewer",reason:"confirmed",approvedAt:"x"},evidence:{support:3,exampleIds:["e1","e2","e3"],rootEvidenceIds:["root1","root2"]}};const pack={version:1 as const,revision:1,id:"project-anchor-knowledge",createdAt:"x",updatedAt:"x",rules:[rule],audit:[]};const options={outputMode:"diagnostic" as const,namespaceSeed:"ACTIVE-PACK",anchorKnowledgePack:pack,minAutoConfidence:.65,protectUnknown:true,contextChars:80} as any;const baseline=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},options);return {text,pack,options,baseline};}
  it("rebuilds translation units and protection from activated learned segments",async()=>{const {activateAnchorKnowledgeRevision,buildActiveAnchorPackage}=await import("../src/index.js");const {pack,options,baseline}=fixture();const state=activateAnchorKnowledgeRevision(undefined,pack,baseline.anchorShadow!,"reviewer","activate","2026-11-16T14:40:00.000Z").state;const result=buildActiveAnchorPackage(baseline,state,options);expect(result.ok).toBe(true);if(!result.ok)return;expect(result.package.activeModelRevision).toBe(1);expect(result.package.translationUnits.map(x=>x.source.trim())).toEqual(["Start","Continue","Exit"]);expect(result.diff.activeTranslationUnits-result.diff.baselineTranslationUnits).toBe(3);});
  it("preserves source segmentation and structural fingerprint",async()=>{const {activateAnchorKnowledgeRevision,buildActiveAnchorPackage}=await import("../src/index.js");const {text,pack,options,baseline}=fixture();const state=activateAnchorKnowledgeRevision(undefined,pack,baseline.anchorShadow!,"reviewer","activate","2026-11-16T14:41:00.000Z").state;const result=buildActiveAnchorPackage(baseline,state,options);expect(result.ok).toBe(true);if(!result.ok)return;expect(result.package.segments.map(x=>x.raw).join("")).toBe(text);expect(result.package.sourceFingerprint).toEqual(baseline.sourceFingerprint);});
  it("refuses reconstruction without an active revision",async()=>{const {buildActiveAnchorPackage}=await import("../src/index.js");const {options,baseline}=fixture();const result=buildActiveAnchorPackage(baseline,{version:1,activeRevision:null,history:[],audits:[]},options);expect(result.ok).toBe(false);expect(result.errors).toContain("当前没有已激活的模型 revision");});
});

describe("anchor calibration and drift monitoring",()=>{
  function rule(){return {id:"r1",commandToken:"#choice",role:"TEXT" as const,valueShape:"{IDENT_ALPHA}",linePolicies:["INLINE" as const],status:"ENABLED" as const,source:{candidateId:"c",subclusterId:"s",reviewItemId:"q",actor:"reviewer",reason:"confirmed",approvedAt:"x"},evidence:{support:30,exampleIds:[],rootEvidenceIds:["root"]}};}
  function shadow(){return {version:1 as const,mode:"SHADOW" as const,packRevision:1,changes:[],summary:{matched:0,unknownReduction:0,reviewReduction:0,toText:0,toProtected:0,highRisk:0,mediumRisk:0,lowRisk:0},gates:{sourceRoundTrip:true,structuralFingerprint:true,hardRuleConflicts:0,manualDecisionReversals:0,highRiskChanges:0,unknownReduction:0,reviewReduction:0},activationEligible:false,blockers:[]};}
  it("marks a score band eligible only after 30 reviews at 99 percent precision with no hard conflicts",async()=>{const {calibrateAnchorOutcomes}=await import("../src/index.js");const outcomes=Array.from({length:100},(_,i)=>({id:`o${i}`,ruleId:"r1",predictedScore:.95,correct:i!==99,hardConflict:false,reviewedAt:"x"}));const report=calibrateAnchorOutcomes(outcomes);const band=report.bands.find(x=>x.min===.9)!;expect(band.reviewed).toBe(100);expect(band.empiricalPrecision).toBe(.99);expect(band.autoEligible).toBe(true);});
  it("downgrades rules by recent error rate and hard conflicts",async()=>{const {evaluateAnchorDrift}=await import("../src/index.js");const pack={version:1 as const,revision:1,id:"p",createdAt:"x",updatedAt:"x",rules:[rule()],audit:[]};const outcomes=Array.from({length:20},(_,i)=>({id:`o${i}`,ruleId:"r1",predictedScore:.9,correct:i>=3,hardConflict:false,reviewedAt:"x"}));const report=evaluateAnchorDrift(pack,shadow(),outcomes);expect(report.rules[0]?.status).toBe("SHADOW_ONLY");expect(report.recommendedMode).toBe("SHADOW_ONLY");const hard=evaluateAnchorDrift(pack,shadow(),[{id:"h",ruleId:"r1",predictedScore:.99,correct:false,hardConflict:true,reviewedAt:"x"}]);expect(hard.rules[0]?.status).toBe("DRIFTED");});
  it("automatically clears the active revision while preserving history on drift",async()=>{const {applyAnchorDriftSafety}=await import("../src/index.js");const state={version:1 as const,activeRevision:1,history:[],audits:[]};const report={version:1 as const,packRevision:1,rules:[],summary:{active:0,weakened:0,shadowOnly:1,drifted:0,unobserved:0},recommendedMode:"SHADOW_ONLY" as const};const next=applyAnchorDriftSafety(state,report,"monitor","error rate exceeded","2026-11-16T15:00:00.000Z");expect(next.activeRevision).toBeNull();expect(next.audits[0]?.errors[0]).toContain("漂移安全降级");});
});

describe("project-conditioned anchor knowledge transfer",()=>{
  it("assigns identical projects native mode",async()=>{const {buildProjectScriptSignature,assessAnchorKnowledgeTransfer}=await import("../src/index.js");const docs=[{sourceName:"scene.txt",text:'#say 杏,「你好。」\n#say 夕莉,「再见。」\n',textAnchorCount:2}];const sig=buildProjectScriptSignature("project-a",docs);const pack={version:1 as const,revision:1,id:"p",createdAt:"x",updatedAt:"x",projectScope:{sourceProjectId:"project-a",sourceSignatureId:sig.signatureId,portability:"PROJECT_ONLY" as const},sourceSignature:sig,rules:[],audit:[]};const result=assessAnchorKnowledgeTransfer(pack,sig);expect(result.allowedMode).toBe("PROJECT_NATIVE");expect(result.transferWeight).toBe(1);});
  it("rejects project-only knowledge in a different project even with similar scripts",async()=>{const {buildProjectScriptSignature,assessAnchorKnowledgeTransfer}=await import("../src/index.js");const source=buildProjectScriptSignature("project-a",[{sourceName:"a.txt",text:'#say 杏,「你好。」\n'}]);const target=buildProjectScriptSignature("project-b",[{sourceName:"b.txt",text:'#say 夕莉,「再见。」\n'}]);const pack={version:1 as const,revision:1,id:"p",createdAt:"x",updatedAt:"x",projectScope:{sourceProjectId:"project-a",sourceSignatureId:source.signatureId,portability:"PROJECT_ONLY" as const},sourceSignature:source,rules:[],audit:[]};const result=assessAnchorKnowledgeTransfer(pack,target);expect(result.allowedMode).toBe("REJECT");expect(result.blockers).toContain("知识包作用域为 PROJECT_ONLY");});
  it("allows portable compatible knowledge only as review-required prior",async()=>{const {buildProjectScriptSignature,assessAnchorKnowledgeTransfer,canActivateTransferredKnowledge}=await import("../src/index.js");const text='#say 杏,「你好。」\n#say 夕莉,「再见。」\n';const source=buildProjectScriptSignature("project-a",[{sourceName:"a.txt",text}]);const target=buildProjectScriptSignature("project-b",[{sourceName:"b.txt",text}]);const pack={version:1 as const,revision:1,id:"p",createdAt:"x",updatedAt:"x",projectScope:{sourceProjectId:"project-a",sourceSignatureId:source.signatureId,portability:"PROJECT_FAMILY" as const},sourceSignature:source,rules:[],audit:[]};const assessment=assessAnchorKnowledgeTransfer(pack,target);expect(assessment.allowedMode).toBe("REVIEW_REQUIRED");expect(assessment.transferWeight).toBe(.2);expect(canActivateTransferredKnowledge(assessment,1).allowed).toBe(false);});
  it("prevents pipeline shadow execution for rejected cross-project knowledge",async()=>{const {buildProjectScriptSignature}=await import("../src/index.js");const text='#choice Start\n';const source=buildProjectScriptSignature("project-a",[{sourceName:"a.txt",text}]);const target=buildProjectScriptSignature("project-b",[{sourceName:"b.ks",text:"@different 100\n"}]);const pack={version:1 as const,revision:1,id:"p",createdAt:"x",updatedAt:"x",projectScope:{sourceProjectId:"project-a",sourceSignatureId:source.signatureId,portability:"PROJECT_ONLY" as const},sourceSignature:source,rules:[],audit:[]};const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"b.ks"},{outputMode:"diagnostic",anchorKnowledgePack:pack,targetProjectSignature:target});expect(pkg.anchorTransferAssessment?.allowedMode).toBe("REJECT");expect(pkg.anchorShadow).toBeUndefined();});
});

describe("target-local transfer learning",()=>{
  it("promotes only rules validated by target-project evidence",async()=>{const {buildProjectScriptSignature,assessAnchorKnowledgeTransfer,assessTransferredRules,rebindTransferredRulesToTarget}=await import("../src/index.js");const text='#choice Start\n#choice Continue\n#choice Exit\n';const source=buildProjectScriptSignature("a",[{sourceName:"a.txt",text}]),target=buildProjectScriptSignature("b",[{sourceName:"b.txt",text}]);const rule={id:"r1",commandToken:"#choice",role:"TEXT" as const,valueShape:"{IDENT_ALPHA}",linePolicies:["INLINE" as const],status:"ENABLED" as const,source:{candidateId:"c",subclusterId:"s",reviewItemId:"q",actor:"a",reason:"r",approvedAt:"x"},evidence:{support:3,exampleIds:[],rootEvidenceIds:["source-root"]}};const pack={version:1 as const,revision:4,id:"p",createdAt:"x",updatedAt:"x",projectScope:{sourceProjectId:"a",sourceSignatureId:source.signatureId,portability:"PROJECT_FAMILY" as const},sourceSignature:source,rules:[rule],audit:[]};const transfer=assessAnchorKnowledgeTransfer(pack,target);const examples=[0,1,2].map(i=>({id:`e${i}`,sourceRuleId:"r1",observedRole:"TEXT" as const,independentEvidence:i<2,hardConflict:false,layoutSimilarity:.97}));const assessment=assessTransferredRules(pack,transfer,examples);expect(assessment[0]?.mode).toBe("REVIEW");const rebound=rebindTransferredRulesToTarget(pack,target,assessment,"target-reviewer","目标项目重新审核通过","2026-11-16T15:30:00Z");expect(rebound.committed).toBe(true);if(!rebound.committed)return;expect(rebound.pack.projectScope).toMatchObject({sourceProjectId:"b",portability:"PROJECT_ONLY"});expect(rebound.pack.rules[0]?.id).toContain(target.signatureId);expect(rebound.pack.rules[0]?.evidence.rootEvidenceIds).toEqual([]);});
  it("rejects transfer after a target hard counterexample",async()=>{const {buildProjectScriptSignature,assessAnchorKnowledgeTransfer,assessTransferredRules}=await import("../src/index.js");const text='#choice Start\n';const source=buildProjectScriptSignature("a",[{sourceName:"a.txt",text}]),target=buildProjectScriptSignature("b",[{sourceName:"b.txt",text}]);const rule={id:"r1",commandToken:"#choice",role:"TEXT" as const,valueShape:"{IDENT_ALPHA}",linePolicies:["INLINE" as const],status:"ENABLED" as const,source:{candidateId:"c",subclusterId:"s",reviewItemId:"q",actor:"a",reason:"r",approvedAt:"x"},evidence:{support:3,exampleIds:[],rootEvidenceIds:["root"]}};const pack={version:1 as const,revision:1,id:"p",createdAt:"x",updatedAt:"x",projectScope:{sourceProjectId:"a",sourceSignatureId:source.signatureId,portability:"PROJECT_FAMILY" as const},sourceSignature:source,rules:[rule],audit:[]};const transfer=assessAnchorKnowledgeTransfer(pack,target);const result=assessTransferredRules(pack,transfer,[{id:"e1",sourceRuleId:"r1",observedRole:"PROTECTED",independentEvidence:true,hardConflict:true,layoutSimilarity:1},{id:"e2",sourceRuleId:"r1",observedRole:"TEXT",independentEvidence:true,hardConflict:false,layoutSimilarity:1},{id:"e3",sourceRuleId:"r1",observedRole:"TEXT",independentEvidence:true,hardConflict:false,layoutSimilarity:1}]);expect(result[0]?.mode).toBe("REJECT");expect(result[0]?.blockers).toContain("目标项目存在硬反例或角色冲突");});
});

describe("cluster review rule propagation",()=>{
  it("uses member normalized shape rather than display fingerprint shape",async()=>{
    const {buildUnknownReviewQueue,unknownDecisionToRule}=await import("../src/index.js");
    const text=";※■5月26日（日）\n;※■5月27日（月）\n;※■5月28日（火）\n";
    const baseline=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic"});
    const queue=buildUnknownReviewQueue(text,baseline.segments,baseline.unknownReview,{projectHash:"cluster-project",documentId:"scene.txt"});
    const cluster=queue.items.find(x=>x.kind==="UNKNOWN_CLUSTER");
    expect(cluster).toBeDefined();
    expect(cluster?.unknown?.shape).toBe(baseline.unknownReview.items[0]?.normalizedShape);
    const rule=unknownDecisionToRule(cluster!,"PROTECT","NORMALIZED_SHAPE","reviewer","cluster confirmed","cluster-project","cluster-rule");
    const learned=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.txt"},{outputMode:"diagnostic",unknownOverrideRules:[rule]});
    expect(learned.stats.labelCounts.UNKNOWN).toBe(0);
    expect(learned.unknownReview.items).toHaveLength(0);
    expect(learned.appliedUnknownRuleIds).toContain("cluster-rule");
  });
});

describe("document-bound segment override rules",()=>{
  it("never applies a segment rule to the same offsets in another document",async()=>{
    const {buildUnknownReviewQueue,unknownDecisionToRule}=await import("../src/index.js");
    const text="特殊項目\n";
    const a=screenDocument({text,metadata:detectMetadata(text),sourceName:"a.ks"},{outputMode:"diagnostic"});
    const queue=buildUnknownReviewQueue(text,a.segments,a.unknownReview,{projectHash:"p",documentId:"a.ks"});
    const item=queue.items.find(x=>x.kind==="UNKNOWN_ITEM")!;
    const rule=unknownDecisionToRule(item,"PROTECT","SEGMENT","reviewer","only a.ks","p","segment-a");
    expect(rule).toMatchObject({documentId:"a.ks",start:item.unknown?.start,end:item.unknown?.end});
    expect(rule.sourceTextHash).toBeTruthy();
    const appliedA=screenDocument({text,metadata:detectMetadata(text),sourceName:"a.ks"},{outputMode:"diagnostic",unknownOverrideRules:[rule]});
    const appliedB=screenDocument({text,metadata:detectMetadata(text),sourceName:"b.ks"},{outputMode:"diagnostic",unknownOverrideRules:[rule]});
    expect(appliedA.stats.labelCounts.UNKNOWN).toBe(0);
    expect(appliedB.stats.labelCounts.UNKNOWN).toBe(1);
  });
  it("invalidates a segment rule when the source document content changes",async()=>{
    const {buildUnknownReviewQueue,unknownDecisionToRule}=await import("../src/index.js");
    const text="特殊項目\n";const changed="特殊事情\n";
    const base=screenDocument({text,metadata:detectMetadata(text),sourceName:"a.ks"},{outputMode:"diagnostic"});
    const queue=buildUnknownReviewQueue(text,base.segments,base.unknownReview,{projectHash:"p",documentId:"a.ks"});
    const rule=unknownDecisionToRule(queue.items.find(x=>x.kind==="UNKNOWN_ITEM")!,"PROTECT","SEGMENT","reviewer","content bound","p","segment-hash");
    const result=screenDocument({text:changed,metadata:detectMetadata(changed),sourceName:"a.ks"},{outputMode:"diagnostic",unknownOverrideRules:[rule]});
    expect(result.stats.labelCounts.UNKNOWN).toBe(1);
    expect(result.appliedUnknownRuleIds).not.toContain("segment-hash");
  });
});

describe("manual review anchor evidence",()=>{
  it("upgrades a reviewed unknown segment to MANUAL_CONFIRMED evidence",()=>{
    const text="特殊項目\n";
    const baseline=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.ks"},{outputMode:"diagnostic"});
    const target=baseline.segments.find(x=>x.classification?.label==="UNKNOWN")!;
    const learned=screenDocument({text,metadata:detectMetadata(text),sourceName:"scene.ks"},{outputMode:"diagnostic",unknownOverrideRules:[{id:"manual-text",scope:"EXACT_TEXT",action:"TRANSLATE_UI",status:"ENABLED",actor:"reviewer",reason:"confirmed",projectHash:"p",exactText:target.raw,createdAt:"2026-11-18T00:00:00Z"}],manualAnchorEvidence:[{documentId:"scene.ks",start:target.start,end:target.end,decisionId:"decision-1",confidence:1}]});
    const anchor=learned.anchorLearning?.anchors.find(x=>x.start===target.start&&x.end===target.end);
    expect(anchor?.evidence.source).toBe("MANUAL_CONFIRMED");
    expect(anchor?.evidence.rootEvidenceIds).toEqual(["decision:decision-1"]);
    expect(anchor?.evidence.confidence).toBe(1);
  });
});