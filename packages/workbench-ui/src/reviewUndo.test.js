import {describe,expect,it} from "vitest";
import {changeProjectItemDecision,decideProjectItem,undoProjectItemDecision} from "./coreAdapter.js";
describe("single review correction",()=>{it("exports undo and change operations",()=>{expect(typeof decideProjectItem).toBe("function");expect(typeof undoProjectItemDecision).toBe("function");expect(typeof changeProjectItemDecision).toBe("function")});});
