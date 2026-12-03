import {describe,expect,it} from "vitest";
import {decideProjectItem} from "./coreAdapter.js";

describe("manual review structural-role binding",()=>{
  it("binds a reviewed item to a structural cluster but does not propagate decisions",()=>{
    const text="#say 美桜,\n「台詞」\n#say 杏,\n「台詞」";
    const start=text.indexOf("美桜");
    const project={
      projectHash:"p",
      documents:[{id:"d",document:{text}}],
      decisionLog:{version:1,projectHash:"p",records:[]},
      reviewQueue:{version:1,projectHash:"p",items:[{
        id:"r1",kind:"UNKNOWN_ITEM",token:"美桜",actions:["PROTECT_UNKNOWN","VIEW_IMPACT"],
        unknown:{
          raw:"美桜",
          occurrences:[{documentId:"d",start,end:start+2}],
          commandIntent:{
            command:"#say",
            slot:{key:"positional:0",contextKey:"x",commandFamily:"#say",kind:"positional",valueShape:"SHORT_LANGUAGE_TOKEN",argumentCount:1},
            primary:"ENTITY_REFERENCE"
          }
        }
      }],summary:{}},
      commandIntentHistory:{version:1,entries:[]},
      commandSlotHistory:{version:2,entries:[]}
    };
    const next=decideProjectItem(project,"r1","PROTECT_UNKNOWN","人物确认","MANUAL_SINGLE",{semanticRole:"ENTITY",updateEvidence:true});
    expect(next.structuralRoleEvidenceLedger.entries).toHaveLength(1);
    expect(next.structuralRoleEvidenceLedger.entries[0]).toMatchObject({itemId:"r1",role:"ENTITY",source:"MANUAL_REVIEW"});
    expect(next.reviewLearning.at(-1).structuralClusterId).toMatch(/^structure:/);
    expect(next.reviewQueue.items).toHaveLength(1);
  });
});
