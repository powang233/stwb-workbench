export type ProviderKind="MACHINE_TRANSLATION"|"MODEL";
export type ProviderStability="OFFICIAL"|"COMMUNITY"|"EXPERIMENTAL";
export type ProviderLoadMode="ANONYMOUS"|"API_KEY"|"BEARER"|"REMOTE_API"|"LOCAL_RUNTIME"|"MODEL_DISCOVERY"|"MANUAL_MODEL_ID"|"HTTP"|"STDIO"|"IPC"|"CUSTOM_REST";
export interface ProviderDescriptor{id:string;name:string;kind:ProviderKind;stability:ProviderStability;loadModes:ProviderLoadMode[];enabledByDefault:boolean;defaultEndpoint?:string;warning?:string;}
export interface ProviderCapabilities{batching:boolean;streaming:boolean;languageDetection:boolean;glossary:boolean;structuredOutput:boolean;maxBatchItems:number;maxCharactersPerRequest:number;maxConcurrency:number;supportsCancellation:boolean;}
export interface TranslationRequest{requestId:string;sourceLanguage?:string;targetLanguage:string;texts:string[];glossary?:Record<string,string>;signal?:AbortSignal;}
export interface TranslationResult{requestId:string;providerId:string;translations:string[];model?:string;detectedLanguage?:string;warnings:string[];usage?:{inputCharacters?:number;inputTokens?:number;outputTokens?:number};}
export interface ProbeResult{health:"READY"|"DEGRADED"|"BLOCKED"|"UNCONFIGURED";latencyMs:number;message:string;models?:string[];}
export interface GenerateRequest{requestId:string;system?:string;prompt:string;maxTokens?:number;signal?:AbortSignal;}
export interface GenerateResult{requestId:string;providerId:string;content:string;model?:string;usage?:{inputTokens?:number;outputTokens?:number};}
export interface TranslationProvider{readonly id:string;readonly displayName:string;readonly kind:ProviderKind;readonly stability:ProviderStability;readonly capabilities:ProviderCapabilities;probe(signal?:AbortSignal):Promise<ProbeResult>;translate(request:TranslationRequest):Promise<TranslationResult>;generate?(request:GenerateRequest):Promise<GenerateResult>;}
export class ProviderError extends Error{constructor(message:string,readonly code:string,readonly retryable=false,readonly status?:number,options?:ErrorOptions){super(message,options);this.name="ProviderError";}}
export interface RoutePolicy{primary:string;fallbacks:string[];maxAttempts:number;allowExperimental:boolean;}
export interface RouteAttempt{providerId:string;ok:boolean;code?:string;message?:string;}
export interface RoutedTranslationResult extends TranslationResult{attempts:RouteAttempt[];}
