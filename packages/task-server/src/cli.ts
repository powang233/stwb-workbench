import { resolve } from "node:path";
import { createTranslationProvider, type TranslationProvider } from "@stwb/translation-core";
import { createTaskHttpServer, JsonProviderConfigStore } from "./server.js";
import { JsonTaskSnapshotStore } from "./snapshot-store.js";

const providerId=process.env.STWB_PROVIDER_ID??"openai-compatible";
const host=process.env.STWB_HOST??"127.0.0.1";
const port=Number(process.env.STWB_PORT??4178);
const envProvider=process.env.STWB_PROVIDER_ENDPOINT&&process.env.STWB_PROVIDER_MODEL?createTranslationProvider({
  id:providerId,
  displayName:process.env.STWB_PROVIDER_NAME,
  endpoint:process.env.STWB_PROVIDER_ENDPOINT,
  model:process.env.STWB_PROVIDER_MODEL,
  apiKey:process.env.STWB_PROVIDER_API_KEY,
}):undefined;
const providerConfigStore=new JsonProviderConfigStore(resolve(process.env.STWB_PROVIDER_CONFIG??".stwb/provider-config.json"));
await providerConfigStore.init();

function buildDefaultProvider(): TranslationProvider | undefined {
  const config=providerConfigStore.get();
  if(config?.endpoint&&config?.model){try{return createTranslationProvider(config)}catch{}}
  return envProvider;
}

const anonymousProxyEndpoint=`http://127.0.0.1:${port}/api/v1/anonymous-translate`;
const app=await createTaskHttpServer({
  host,
  port,
  store:new JsonTaskSnapshotStore(resolve(process.env.STWB_TASK_STORE??".stwb/tasks.json")),
  bearerToken:process.env.STWB_BEARER_TOKEN,
  allowedOrigins:(process.env.STWB_ALLOWED_ORIGINS??"http://localhost:5173,http://127.0.0.1:5173").split(","),
  providerConfigStore,
  resolveProvider:(id)=>id===providerId?buildDefaultProvider():(id==="bing-web"||id==="google-web")?createTranslationProvider({id,endpoint:anonymousProxyEndpoint}):undefined,
  resolveDefaultProvider:buildDefaultProvider,
});
const address=await app.listen();
console.log(`STWB task server listening on http://${address.host}:${address.port}`);
for(const signal of ["SIGINT","SIGTERM"]){process.on(signal,()=>void app.close().finally(()=>process.exit(0)))}