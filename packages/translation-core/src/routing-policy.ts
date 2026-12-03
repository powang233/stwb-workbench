import type{RoutePolicy}from"./types.js";
export type TranslationRouteMode="BASIC"|"ADVANCED"|"TEAM";
export type TextRouteKind="UI_SHORT"|"DIALOGUE"|"STORY_HIGH_VALUE"|"ENTITY_OR_TERM"|"UNKNOWN"|"DEFAULT";
export interface AdvancedRouteMap{UI_SHORT?:string;DIALOGUE?:string;STORY_HIGH_VALUE?:string;UNKNOWN?:string;DEFAULT:string;}
export interface TeamTranslationPolicy{providerAllowlist:string[];monthlyBudget?:number;projectQuotaCharacters?:number;maxConcurrency:number;requireReview:boolean;allowExperimental:false;}
export function selectProviderForText(kind:TextRouteKind,map:AdvancedRouteMap):string|null{if(kind==="ENTITY_OR_TERM")return null;return map[kind as keyof AdvancedRouteMap]??map.DEFAULT;}
export function buildBasicRoute(primary:string,fallback:string|undefined,allowExperimental=false):RoutePolicy{return{primary,fallbacks:fallback?[fallback]:[],maxAttempts:fallback?2:1,allowExperimental};}
export function enforceTeamProvider(providerId:string,policy:TeamTranslationPolicy):void{if(!policy.providerAllowlist.includes(providerId))throw new Error(`团队策略禁止 Provider: ${providerId}`);}
