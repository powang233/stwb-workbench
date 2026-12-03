import {describe,expect,it} from "vitest";import {buildNamedPairObservations,observeDocumentStructure} from "../src/index.js";
const text=`#voice 杏=an10000
#voice 爽=su10000
#face file=image/fsu/se103
#say 杏,`;
describe("named pair observation",()=>{
 it("records dynamic key and value independently without semantic roles",()=>{const pairs=buildNamedPairObservations(observeDocumentStructure("d",text));expect(pairs[0]).toMatchObject({key:"杏",keyShape:"SHORT_LANGUAGE_TOKEN",value:"an10000",valueShape:"IDENT",keyRoleHypothesis:null,valueRoleHypothesis:null});expect(pairs[1]).toMatchObject({key:"爽",value:"su10000"});});
 it("records declared keys without treating the key as the value",()=>{const pair=buildNamedPairObservations(observeDocumentStructure("d",text)).find(x=>x.key==="file")!;expect(pair).toMatchObject({key:"file",keyShape:"IDENT",value:"image/fsu/se103",valueShape:"RESOURCE"});expect(pair.keyStart).toBeLessThan(pair.valueStart);});
 it("does not emit positional arguments",()=>{const pairs=buildNamedPairObservations(observeDocumentStructure("d",text));expect(pairs.some(x=>x.commandToken==="#say")).toBe(false);});
});
