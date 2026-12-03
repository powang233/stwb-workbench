export type EndpointMode="CHAT_COMPLETIONS"|"RESPONSES"|"AUTO";
export type HarnessTransport="HTTP"|"STDIO"|"IPC";
export type CliInputMode="STDIN_JSON"|"STDIN_TEXT"|"TEMP_FILE";
export type CliOutputMode="STDOUT_JSON"|"STDOUT_TEXT"|"OUTPUT_FILE";
export type LocalModelSource={mode:"FILE";path:string}|{mode:"DIRECTORY";path:string}|{mode:"RUNTIME_MODEL_NAME";runtime:string;model:string}|{mode:"MANIFEST";manifestPath:string};
export interface OpenAICompatibleSettings{baseUrl:string;apiKeyRef?:string;model:string;endpointMode:EndpointMode;timeoutMs:number;contextWindow?:number;}
export interface OllamaSettings{baseUrl:string;model:string;keepAlive?:string;}
export interface HarnessProviderSettings{transport:HarnessTransport;endpoint?:string;command?:string;args?:string[];workingDirectory?:string;environmentSecretRefs?:Record<string,string>;}
export interface CliModelProviderSettings{executable:string;argsTemplate:string[];inputMode:CliInputMode;outputMode:CliOutputMode;timeoutMs:number;maxOutputBytes:number;workingDirectory?:string;}
export function validateHarnessSettings(settings:HarnessProviderSettings):string[]{const errors:string[]=[];if(settings.transport==="HTTP"&&!settings.endpoint)errors.push("HTTP transport 缺少 endpoint");if(settings.transport==="STDIO"&&!settings.command)errors.push("STDIO transport 缺少 command");if(settings.transport==="IPC"&&settings.endpoint?.startsWith("http"))errors.push("IPC endpoint 不能使用 HTTP URL");if(settings.args?.some(x=>x.includes("${text}")))errors.push("禁止将翻译文本放入命令行参数");return errors;}
export function validateCliSettings(settings:CliModelProviderSettings):string[]{const errors:string[]=[];if(!settings.executable.trim())errors.push("缺少 executable");if(settings.argsTemplate.some(x=>x.includes("${text}")))errors.push("禁止将翻译文本放入命令行参数");if(settings.timeoutMs<1000||settings.timeoutMs>900000)errors.push("timeoutMs 必须在 1000 到 900000 之间");if(settings.maxOutputBytes<1024||settings.maxOutputBytes>100*1024*1024)errors.push("maxOutputBytes 必须在 1KB 到 100MB 之间");return errors;}
