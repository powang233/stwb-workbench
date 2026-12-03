import type{ProviderStability}from"./types.js";
export type DataSensitivity="PUBLIC"|"INTERNAL"|"CONFIDENTIAL"|"RESTRICTED";
export interface TranslationPrivacyPolicy{allowRemoteFor:DataSensitivity[];allowExperimentalFor:DataSensitivity[];requireLocalFor:DataSensitivity[];}
export function enforcePrivacyPolicy(sensitivity:DataSensitivity,stability:ProviderStability,isLocal:boolean,policy:TranslationPrivacyPolicy):void{if(policy.requireLocalFor.includes(sensitivity)&&!isLocal)throw new Error(`${sensitivity} 文本必须使用本地 Provider`);if(!isLocal&&!policy.allowRemoteFor.includes(sensitivity))throw new Error(`${sensitivity} 文本禁止发送到远程 Provider`);if(stability==="EXPERIMENTAL"&&!policy.allowExperimentalFor.includes(sensitivity))throw new Error(`${sensitivity} 文本禁止使用实验性 Provider`);}
