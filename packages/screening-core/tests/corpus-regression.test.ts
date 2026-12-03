import {describe,expect,it} from "vitest";
import corpus from "../fixtures/regression/candidate-corpus.json";
import {assertCorpusThresholds,detectMetadata,evaluateCorpusCase,screenDocument,summarizeCorpus} from "../src/index.js";
describe("realistic extraction and lossless round trip corpus",()=>{
 const results=corpus.map(test=>evaluateCorpusCase(test,screenDocument({text:test.source,metadata:detectMetadata(test.source),sourceName:`${test.id}.txt`},{namespaceSeed:`CORPUS-${test.id}`,minAutoConfidence:.2})));
 const metrics=summarizeCorpus(results);
 it("reports measurable corpus metrics",()=>{expect(metrics.cases).toBe(corpus.length);expect(metrics.expectedText).toBeGreaterThan(0);});
 it("preserves source exactly with identity translations",()=>expect(metrics.roundTripFailures).toBe(0));
 it("preserves required placeholders",()=>expect(metrics.tokenFailures).toBe(0));
 it("meets initial extraction gates",()=>assertCorpusThresholds(metrics,{recall:.8,precision:.8,roundTripFailures:0,tokenFailures:0}));
});
