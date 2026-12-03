import type{ProviderDescriptor}from"./types.js";
export const BUILTIN_TRANSLATION_PROVIDERS:readonly ProviderDescriptor[]=[
{id:"azure-translator",name:"Azure Translator",kind:"MACHINE_TRANSLATION",stability:"OFFICIAL",loadModes:["API_KEY","BEARER"],enabledByDefault:false,defaultEndpoint:"https://api.cognitive.microsofttranslator.com"},
{id:"google-cloud-v2",name:"Google Cloud Translation v2",kind:"MACHINE_TRANSLATION",stability:"OFFICIAL",loadModes:["API_KEY"],enabledByDefault:false,defaultEndpoint:"https://translation.googleapis.com/language/translate/v2"},
{id:"openai-compatible",name:"OpenAI-compatible",kind:"MODEL",stability:"OFFICIAL",loadModes:["REMOTE_API","MODEL_DISCOVERY","MANUAL_MODEL_ID"],enabledByDefault:false,defaultEndpoint:"http://127.0.0.1:8000/v1"},
{id:"ollama",name:"Ollama",kind:"MODEL",stability:"COMMUNITY",loadModes:["LOCAL_RUNTIME","REMOTE_API","MODEL_DISCOVERY","MANUAL_MODEL_ID"],enabledByDefault:true,defaultEndpoint:"http://127.0.0.1:11434/v1"},
{id:"lm-studio",name:"LM Studio",kind:"MODEL",stability:"COMMUNITY",loadModes:["LOCAL_RUNTIME","REMOTE_API","MODEL_DISCOVERY","MANUAL_MODEL_ID"],enabledByDefault:false,defaultEndpoint:"http://127.0.0.1:1234/v1"},
{id:"custom-rest",name:"自定义 HTTP 服务",kind:"MACHINE_TRANSLATION",stability:"COMMUNITY",loadModes:["CUSTOM_REST"],enabledByDefault:false},
{id:"bing-web",name:"Bing 网页翻译（实验性）",kind:"MACHINE_TRANSLATION",stability:"EXPERIMENTAL",loadModes:["ANONYMOUS"],enabledByDefault:false,defaultEndpoint:"http://127.0.0.1:4178/api/v1/anonymous-translate",warning:"可能限流、验证码或接口变化，不应用于保密脚本。"},
{id:"google-web",name:"Google 网页翻译（实验性）",kind:"MACHINE_TRANSLATION",stability:"EXPERIMENTAL",loadModes:["ANONYMOUS"],enabledByDefault:false,defaultEndpoint:"http://127.0.0.1:4178/api/v1/anonymous-translate",warning:"可能限流、验证码或接口变化，不应用于保密脚本。"}
];
export function providerDescriptor(id:string):ProviderDescriptor|undefined{return BUILTIN_TRANSLATION_PROVIDERS.find(x=>x.id===id);}