import {describe,expect,it} from "vitest";
import {analyzeBytes,analyzeDocuments,serializeProject,restoreProjectState} from "./coreAdapter.js";

function buildProject(){
  const source="*,map504b,800\n*,map010,800\n*,map777c,800\n#say x,\"hello\"\nToday is nice.\n// comment\n*label0|\n";
  const bytes=new TextEncoder().encode(source);
  const session=analyzeBytes(bytes,"scene.txt");
  return analyzeDocuments([{id:"scene.txt",bytes,document:session.document}]);
}

describe("round-trip determinism diagnostic",()=>{
  it("serialize -> restore -> serialize is byte-identical",()=>{
    const project=buildProject();
    const raw=serializeProject(project);
    const snapshot=restoreProjectState(raw);
    const raw2=serializeProject(snapshot.project,snapshot.workspace);
    if(raw!==raw2){
      const a=JSON.parse(raw),b=JSON.parse(raw2);
      const projA=a.project,projB=b.project;
      for(const k of new Set([...Object.keys(projA),...Object.keys(projB)])){
        const sa=JSON.stringify(projA[k]),sb=JSON.stringify(projB[k]);
        if(sa!==sb)console.error(`DIFF project.${k}:`,sa?.slice(0,300),"<<<VS>>>",sb?.slice(0,300));
      }
      const wa=a.workspace,wb=b.workspace;
      for(const k of new Set([...Object.keys(wa),...Object.keys(wb)])){
        const sa=JSON.stringify(wa[k]),sb=JSON.stringify(wb[k]);
        if(sa!==sb)console.error(`DIFF workspace.${k}:`,sa?.slice(0,300),"<<<VS>>>",sb?.slice(0,300));
      }
    }
    expect(raw).toBe(raw2);
  });
});
