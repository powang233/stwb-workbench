import {describe,expect,it} from "vitest";
import {applyCandidateIntentEvidence,candidateIntentEvidence} from "../src/index.js";
const base:any={label:"UNKNOWN",scores:{PROTECTED:5,ENTITY:0,TEXT:20,UNKNOWN:40},confidence:.5,margin:.2,ambiguity:.8,reviewRecommended:true,reasons:[],policy:"REVIEW"};
describe("candidate intent evidence before UNKNOWN review",()=>{
 it("promotes named text candidates",()=>{const text='custom text="欢迎回来"';const start=text.indexOf("欢迎回来");const segment:any={id:"s",start,end:start+4,raw:"欢迎回来"};const evidence=candidateIntentEvidence(text,segment)!;const result=applyCandidateIntentEvidence(base,evidence);expect(evidence.argument?.name).toBe("text");expect(result.scores.TEXT).toBeGreaterThan(base.scores.TEXT);expect(result.label).toBe("TEXT");});
 it("protects resource parameters even in mixed commands",()=>{const text='custom icon="button.png" caption="开始游戏"';const start=text.indexOf("button.png");const segment:any={id:"s",start,end:start+10,raw:"button.png"};const result=applyCandidateIntentEvidence(base,candidateIntentEvidence(text,segment));expect(result.scores.PROTECTED).toBeGreaterThan(result.scores.TEXT);expect(result.label).toBe("PROTECTED");});
});
