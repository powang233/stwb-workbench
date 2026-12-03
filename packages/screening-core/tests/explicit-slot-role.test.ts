import {describe,expect,it} from "vitest";
import {createCommandSlotHistory,recordExplicitCommandSlotRole} from "../src/index.js";
describe("explicit semantic role learning",()=>{it("learns the human selected role rather than the previous guess",()=>{let h=createCommandSlotHistory();h=recordExplicitCommandSlotRole(h,"message","named:voice","RESOURCE");expect(h.entries[0]).toMatchObject({role:"RESOURCE",positive:1,weightedPositive:1})});});
