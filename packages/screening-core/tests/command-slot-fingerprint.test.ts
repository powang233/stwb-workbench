import {describe,expect,it} from "vitest";
import {buildCommandSlotFingerprint,parseCommandLine} from "../src/index.js";
function quoted(line:string){const parsed=parseCommandLine(line)!;const argument=parsed.arguments.find(item=>item.open&&/你好/.test(item.value??""));return buildCommandSlotFingerprint(parsed,argument);}
describe("structural slot fingerprints",()=>{
 it("uses structural keys and preserves parser exact positions",()=>{const a=quoted('adv "你好"');const b=quoted('adv alice "你好"');expect(a.key).toMatch(/^struct:/);expect(b.key).toMatch(/^struct:/);expect(a.exactKey).toBe("positional:0");expect(b.exactKey).toBe("positional:0");});
 it("keeps named parameters stable",()=>{const parsed=parseCommandLine('message speaker="alice" text="你好"')!;const arg=parsed.arguments.find(item=>item.name==="text");expect(buildCommandSlotFingerprint(parsed,arg).key).toBe("named:text");});
 it("distinguishes quoted and bare positions",()=>{const parsed=parseCommandLine('cmd alice "你好" wait')!;const args=parsed.arguments.filter(item=>item.kind==="positional");expect(buildCommandSlotFingerprint(parsed,args[0]).key).not.toBe(buildCommandSlotFingerprint(parsed,args[1]).key);});
});
 it("emits a versioned context fingerprint",()=>{const parsed=parseCommandLine('message2 speaker="alice" text="你好"')!;const arg=parsed.arguments.find(item=>item.name==="text");const fp=buildCommandSlotFingerprint(parsed,arg);expect(fp.version).toBe(2);expect(fp.commandFamily).toBe("message");expect(fp.contextKey).toContain("named:text");expect(fp.valueShape).toBe("QUOTED");});
