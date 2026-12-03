import { screenDocument } from "./pipeline.js";
import type { ScreeningOptions, ScreeningPackage, SourceDocument } from "./types.js";
/** Cooperative entrypoint. Yields before CPU work so callers can paint UI or abort. */
export async function screenDocumentAsync(document:SourceDocument,options:Partial<ScreeningOptions>={}):Promise<ScreeningPackage>{
  await new Promise<void>(resolve=>setTimeout(resolve,0));
  if(options.signal?.aborted)throw new Error("筛查已取消: before-start");
  return screenDocument(document,options);
}

export interface WorkerRequest { id:string; document:SourceDocument; options?:Omit<Partial<ScreeningOptions>,"signal"|"onProgress">; }
export interface WorkerSuccess { id:string; ok:true; package:ScreeningPackage; }
export interface WorkerFailure { id:string; ok:false; error:string; }
export type WorkerResponse=WorkerSuccess|WorkerFailure;

/** Install inside a dedicated Web Worker. Keeps browser UI thread unblocked. */
export function installScreeningWorker(scope:{onmessage:((event:MessageEvent<WorkerRequest>)=>void)|null;postMessage:(value:WorkerResponse)=>void}):void{
  scope.onmessage=(event)=>{const {id,document,options}=event.data;try{scope.postMessage({id,ok:true,package:screenDocument(document,options??{})});}catch(error){scope.postMessage({id,ok:false,error:error instanceof Error?error.message:String(error)});}};
}
