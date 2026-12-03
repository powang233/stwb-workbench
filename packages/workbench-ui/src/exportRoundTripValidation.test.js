import {describe,expect,it} from "vitest";
import {validateExportRoundTrip} from "./coreAdapter.js";
const project=text=>({documents:[{id:"f",document:{text,sourceName:"a.ks"}}]});
describe("export structural round-trip",()=>{it("accepts translated text when protected structure is unchanged",()=>{const result=validateExportRoundTrip(project("こんにちは [l][r]"),[{id:"f",sourceName:"a.ks",restoredText:"你好 [l][r]"}]);expect(result.ok).toBe(true)});it("rejects changed protected markup",()=>{const result=validateExportRoundTrip(project("こんにちは [l][r]"),[{id:"f",sourceName:"a.ks",restoredText:"你好 [l]"}]);expect(result.ok).toBe(false);expect(result.files[0].errors.join(" ")).toContain("结构节点")});});
