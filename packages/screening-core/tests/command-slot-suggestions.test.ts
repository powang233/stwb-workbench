import {describe,expect,it} from "vitest";
import {buildCommandSlotSuggestions,createCommandSlotHistory,recordCommandSlotReview} from "../src/index.js";
const item=(id:string,slot:string)=>({id,sourceKey:{version:1,documentId:"d",sourceTextHash:"h",kind:"UNKNOWN_ITEM",start:1,end:2,normalizedShape:"x"},kind:"UNKNOWN_ITEM",token:id,status:"UNKNOWN",reason:"x",risk:"LOW",actions:["CLASSIFY_UNKNOWN"],unknown:{scope:"SEGMENT",raw:id,shape:"x",count:1,start:1,end:2,commandIntent:{command:"message",slot:{key:slot,kind:"named",name:slot.slice(6)},primary:"TEXT_OUTPUT",confidence:.8,margin:.3,ambiguous:false,hypotheses:[]}}} as any);
describe("slot batch suggestions",()=>{
 it("previews only matching unresolved slots",()=>{let h=createCommandSlotHistory();for(let i=0;i<6;i++)h=recordCommandSlotReview(h,"message","named:text","TEXT_OUTPUT","CLASSIFY_UNKNOWN");const queue={version:1,items:[item("a","named:text"),item("b","named:voice")],summary:{high:0,medium:0,low:2}} as any;const suggestions=buildCommandSlotSuggestions(queue,h);expect(suggestions[0]).toMatchObject({eligible:true,recommendedAction:"CLASSIFY_UNKNOWN"});expect(suggestions[0].planToken).toMatch(/^plan-/);expect(suggestions[0].candidates.map((x:any)=>x.itemId)).toEqual(["a"]);});
 it("marks suggestions ineligible below threshold",()=>{let h=createCommandSlotHistory();h=recordCommandSlotReview(h,"message","named:text","TEXT_OUTPUT","CLASSIFY_UNKNOWN");const suggestion=buildCommandSlotSuggestions({version:1,items:[item("a","named:text")],summary:{high:0,medium:0,low:1}} as any,h)[0]!;expect(suggestion.eligible).toBe(false);});
});

it("matches positional shadow candidates from explicit structural fields",()=>{
 const history={version:2,entries:[{command:"say",commandFamily:"say",slotKey:"struct:end0:BOL>VALUE>EOL",contextKey:"say|source-context",role:"ENTITY",kind:"positional",valueShape:"VALUE",argumentCount:1,absoluteIndex:0,indexFromEnd:0,leftType:"BOL",rightType:"EOL",positive:1,negative:0,weightedPositive:1,weightedNegative:0,samples:1,conflicts:0,confidence:1,evidenceGroups:[],distinctProjects:1,distinctDocuments:1}]} as any;
 const candidate={...item("speaker","struct:end0:BOL>VALUE>EOL"),unknown:{...item("speaker","struct:end0:BOL>VALUE>EOL").unknown,commandIntent:{command:"say2",slot:{version:2,key:"struct:end0:BOL>VALUE>EOL",kind:"positional",contextKey:"say|candidate-context",commandFamily:"say",argumentCount:1,valueShape:"VALUE",index:0,indexFromEnd:0,leftType:"BOL",rightType:"EOL"},primary:"ENTITY_REFERENCE",confidence:.8,margin:.3,ambiguous:false,hypotheses:[]}}} as any;
 const suggestion=buildCommandSlotSuggestions({version:1,items:[candidate],summary:{high:0,medium:0,low:1}} as any,history)[0]!;
 expect(suggestion.candidates).toHaveLength(0);
 expect(suggestion.shadowCandidates.map(x=>x.itemId)).toEqual(["speaker"]);
});

it("does not shadow-match positional candidates with different neighbours",()=>{
 const history={version:2,entries:[{command:"say",commandFamily:"say",slotKey:"struct:end0:BOL>VALUE>EOL",contextKey:"say|source-context",role:"ENTITY",kind:"positional",valueShape:"VALUE",argumentCount:1,indexFromEnd:0,leftType:"BOL",rightType:"EOL",positive:1,negative:0,weightedPositive:1,weightedNegative:0,samples:1,conflicts:0,confidence:1,evidenceGroups:[]}]} as any;
 const candidate={...item("speaker","struct:end0:BOL>VALUE>EOL"),unknown:{...item("speaker","struct:end0:BOL>VALUE>EOL").unknown,commandIntent:{command:"say2",slot:{version:2,key:"struct:end0:BOL>VALUE>EOL",kind:"positional",contextKey:"say|candidate-context",commandFamily:"say",argumentCount:1,valueShape:"VALUE",indexFromEnd:0,leftType:"named:IDENT",rightType:"EOL"},primary:"ENTITY_REFERENCE",confidence:.8,margin:.3,ambiguous:false,hypotheses:[]}}} as any;
 expect(buildCommandSlotSuggestions({version:1,items:[candidate],summary:{high:0,medium:0,low:1}} as any,history)).toEqual([]);
});

it("reports shadow precision as unverified until shadow candidates are reviewed",()=>{
 const history={version:2,entries:[{command:"say",commandFamily:"say",slotKey:"struct:end0:BOL>VALUE>EOL",contextKey:"say|source",role:"ENTITY",kind:"positional",valueShape:"VALUE",argumentCount:1,indexFromEnd:0,leftType:"BOL",rightType:"EOL",positive:12,negative:0,weightedPositive:12,weightedNegative:0,samples:12,conflicts:0,confidence:1,evidenceGroups:[]}]} as any;
 const candidate={...item("speaker","struct:end0:BOL>VALUE>EOL"),unknown:{...item("speaker","struct:end0:BOL>VALUE>EOL").unknown,commandIntent:{command:"say2",slot:{version:2,key:"struct:end0:BOL>VALUE>EOL",kind:"positional",contextKey:"say|candidate",commandFamily:"say",argumentCount:1,valueShape:"VALUE",indexFromEnd:0,leftType:"BOL",rightType:"EOL"},primary:"ENTITY_REFERENCE",confidence:.8,margin:.3,ambiguous:false,hypotheses:[]}}} as any;
 const suggestion=buildCommandSlotSuggestions({version:1,items:[candidate],summary:{high:0,medium:0,low:1}} as any,history)[0]!;
 expect(suggestion.shadow).toMatchObject({reviewed:0,shadowPrecision:null});
});
