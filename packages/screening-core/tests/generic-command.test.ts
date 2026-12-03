import { describe, expect, it } from "vitest";
import { discoverParameterizedTemplates, executeKnowledgePacks, parseCommandLine } from "../src/index.js";
import type { KnowledgePack } from "../src/index.js";

describe("generic parameterized command compiler",()=>{
  it("parses optional named arguments, flags, reordered arguments, and quoted spaces",()=>{
    const a=parseCommandLine('@talk name="杏" voice="voice/001.ogg" text="你好 世界" wait');
    expect(a?.token).toBe("@talk");
    expect(a?.arguments.map(x=>[x.kind,x.name,x.value])).toEqual([
      ["named","name","杏"],["named","voice","voice/001.ogg"],["named","text","你好 世界"],["flag","wait",undefined]
    ]);
  });
  it("discovers one schema across missing and reordered optional parameters",()=>{
    const source=[
      '@talk name="杏" text="你好"',
      '@talk text="再见"',
      '@talk voice="v/1.ogg" text="等等" name="凛"',
      '@talk text="回来" wait'
    ].join("\n");
    const report=discoverParameterizedTemplates(source);const t=report.templates[0]!;
    expect(report.templates).toHaveLength(1);expect(t.token).toBe("@talk");expect(t.orderSensitive).toBe(false);
    expect(t.parameters.find(x=>x.key==="text")?.cardinality).toBe("1");
    expect(t.parameters.find(x=>x.key==="name")?.cardinality).toBe("0..1");
    expect(t.parameters.find(x=>x.key==="voice")?.role).toBe("PROTECTED");
    expect(t.parameters.find(x=>x.key==="wait")?.mode).toBe("flag");
  });
  it("extracts only semantic values and localizes a newly observed parameter",()=>{
    const source='@talk mood="angry" text="你好" name="杏" voice="v/1.ogg"';
    const pack:KnowledgePack={id:"project",family:"scenario",extensions:[],notes:"test",commandTemplates:[{
      kind:"parameterized",token:"@talk",argumentMode:"NAMED",orderSensitive:false,evidenceCount:10,confidence:.9,parameters:[
        {key:"name",mode:"named",cardinality:"0..1",role:"SPEAKER",presence:.7,samples:["杏"]},
        {key:"text",mode:"named",cardinality:"1",role:"TEXT",presence:1,samples:["你好"]},
        {key:"voice",mode:"named",cardinality:"0..1",role:"PROTECTED",presence:.2,samples:["v/1.ogg"]}
      ]
    }]};
    const out=executeKnowledgePacks(source,[pack]);
    expect(out.semanticRanges.map(x=>source.slice(x.start,x.end))).toEqual(["你好","杏"]);
    expect(out.evidence).toContain("project:@talk:unknown-parameter:mood");
    expect(out.evidence.some(x=>x.includes("unknown-parameter:text"))).toBe(false);
  });
});

describe("project promotion",()=>{
  it("promotes optional named parameters into the executable knowledge pack",async()=>{
    const {decodeDocument,discoverProjectTemplates,promoteProjectTemplates}=await import("../src/index.js");
    const text=['@talk name="杏" text="你好"','@talk text="再见"','@talk voice="v/1.ogg" text="等等" name="凛"'].join('\n');
    const discovery=discoverProjectTemplates([{id:"a.ks",document:decodeDocument(new TextEncoder().encode(text),"a.ks")}]);
    const pack=promoteProjectTemplates(discovery,"project",1);
    const template=pack.commandTemplates?.find(x=>x.token==="@talk");
    expect(template?.kind).toBe("parameterized");
    if(template?.kind==="parameterized"){
      expect(template.parameters.find(x=>x.key==="name")?.cardinality).toBe("0..1");
      expect(template.parameters.find(x=>x.key==="text")?.role).toBe("TEXT");
    }
  });
});

describe("parameter schema review queue",()=>{
  it("exposes optionality and roles to the professional review UI",async()=>{
    const {buildReviewQueue,decodeDocument,discoverProjectTemplates}=await import("../src/index.js");
    const text=['@talk name="杏" text="你好"','@talk text="再见"','@talk voice="v/1.ogg" text="等等" name="凛"'].join('\n');
    const document=decodeDocument(new TextEncoder().encode(text),"a.ks");
    const discovery=discoverProjectTemplates([{id:"a.ks",document}]);
    const queue=buildReviewQueue([{id:"a.ks",document}],discovery,{version:1,packs:[]});
    const item=queue.items.find(x=>x.token==="@talk");
    expect(item?.parameterizedTemplate?.parameters.find(x=>x.key==="name")?.cardinality).toBe("0..1");
    expect(item?.reason).toContain("可选");
  });
});


describe("parameter cardinality validation",()=>{
  const template={kind:"parameterized",token:"@talk",argumentMode:"NAMED",orderSensitive:false,evidenceCount:10,confidence:.9,parameters:[{key:"text",mode:"named",cardinality:"1",role:"TEXT",presence:1,samples:[]},{key:"name",mode:"named",cardinality:"0..1",role:"SPEAKER",presence:.5,samples:[]}]} as const;
  it("reports a missing required parameter",async()=>{const {executeParameterizedTemplate}=await import("../src/index.js");const out=executeParameterizedTemplate('@talk name="杏"',0,template,"test")!;expect(out.violations[0]?.code).toBe("MISSING_REQUIRED")});
  it("reports duplicate single-value parameters",async()=>{const {executeParameterizedTemplate}=await import("../src/index.js");const out=executeParameterizedTemplate('@talk text="一" text="二"',0,template,"test")!;expect(out.violations[0]?.code).toBe("DUPLICATE_SINGLE")});
});
