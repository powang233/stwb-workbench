import {describe,it,expect} from "vitest";
import {readFile,readdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {detectMetadata,screenDocument,createScreeningSnapshot,diffScreeningSnapshots} from "../src/index.js";
const root=new URL("../fixtures/",import.meta.url);
describe("golden screening corpus",()=>{
  it("matches committed snapshots and preserves translation unit ids",async()=>{
    for(const group of await readdir(root,{withFileTypes:true})){
      if(!group.isDirectory())continue;
      const dir=new URL(`${group.name}/`,root);
      for(const entry of await readdir(dir,{withFileTypes:true})){
        if(!entry.isFile()||entry.name.endsWith(".snapshot.json"))continue;
        const file=new URL(entry.name,dir);const text=await readFile(file,"utf8");
        const expected=JSON.parse(await readFile(new URL(`${entry.name}.snapshot.json`,dir),"utf8"));
        const actual=createScreeningSnapshot(screenDocument({text,metadata:detectMetadata(text)},{outputMode:"diagnostic"}));
        const diff=diffScreeningSnapshots(expected,actual);
        expect(diff,`fixture: ${fileURLToPath(file)}`).toEqual({translationUnitDelta:0,protectedPlaceholderDelta:0,unknownSegmentDelta:0,addedSourceKeys:[],removedSourceKeys:[],changedLabels:{},hasSourceKeyDrift:false});
      }
    }
  });
});


describe("Kirikiri translation-unit regression",()=>{
  it("emits the speaker-prefixed KAG dialogue as one translation unit",async()=>{
    const file=new URL("../fixtures/kirikiri/basic.ks",import.meta.url);
    const text=await readFile(file,"utf8");
    const pkg=screenDocument({text,metadata:detectMetadata(text),sourceName:"basic.ks"},{namespaceSeed:"kirikiri-unit",outputMode:"translation"});
    expect(pkg.translationUnits).toHaveLength(1);
    expect(pkg.translationUnits[0]).toMatchObject({id:"T1",label:"TEXT",source:"アリス「明日、屋上で待ってるね。」[l][r]"});
  });
});
