import {describe,expect,it} from "vitest";
import {basicRoleForAction,normalizeReviewDecision} from "./reviewDecisionPolicy.js";
describe("review decision policy",()=>{
 it("maps semantic roles to review actions",()=>{expect(normalizeReviewDecision({role:"TEXT",reason:"x"})).toMatchObject({action:"CLASSIFY_UNKNOWN",semanticRole:"TEXT",updateEvidence:true});expect(normalizeReviewDecision({role:"RESOURCE",reason:"x"})).toMatchObject({action:"PROTECT_UNKNOWN",semanticRole:"RESOURCE"});expect(normalizeReviewDecision({role:"UNKNOWN",reason:"x"})).toMatchObject({action:"KEEP_UNKNOWN",updateEvidence:false});});
 it("keeps basic mode simple but still learns definite decisions",()=>{expect(normalizeReviewDecision({role:"DATA",reason:"x",updateEvidence:false},"basic").updateEvidence).toBe(true);expect(basicRoleForAction("KEEP_UNKNOWN")).toBe("UNKNOWN");});
});

it("supports explicit speaker and term roles",()=>{
 expect(normalizeReviewDecision({role:"SPEAKER",reason:"x"})).toMatchObject({action:"PROTECT_UNKNOWN",semanticRole:"SPEAKER",updateEvidence:true});
 expect(normalizeReviewDecision({role:"TERM",reason:"x"})).toMatchObject({action:"PROTECT_UNKNOWN",semanticRole:"TERM",updateEvidence:true});
});
