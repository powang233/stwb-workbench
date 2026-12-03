import {describe,expect,it} from "vitest";
import {segmentDocument} from "../src/segmenter.js";
import {extractFeatures} from "../src/features.js";
import {buildGlobalStats} from "../src/stats.js";
import {classifySegment} from "../src/scorer.js";
const classify=(text:string)=>{const segment=segmentDocument(text,[],true)[0]!;return classifySegment(segment,extractFeatures(segment,buildGlobalStats(text)));};
describe("long Japanese natural language",()=>{
 it("classifies a long Japanese continuation line as TEXT without terminal punctuation",()=>{expect(classify("どうやら、先輩の中でまだ優先順位のようなものが").label).toBe("TEXT");});
 it("classifies ordinary long Japanese narration as TEXT",()=>{expect(classify("風呂にでも入ろうと部屋から出て来たのだが").label).toBe("TEXT");});
 it("keeps a short particle uncertain",()=>{expect(classify("と").label).toBe("UNKNOWN");});
 it("does not turn command or assignment lines into TEXT",()=>{expect(classify("@chan pos=308,20,105 time=800").label).not.toBe("TEXT");expect(classify("voice=Scenario/an01.ogg").label).not.toBe("TEXT");});
});
