export const TRANSLATION_LANGUAGES=[
{code:"auto",name:"自动检测"},{code:"zh-Hans",name:"简体中文"},{code:"zh-Hant",name:"繁体中文"},{code:"ja",name:"日语"},{code:"en",name:"英语"},{code:"ko",name:"韩语"},{code:"fr",name:"法语"},{code:"de",name:"德语"},{code:"es",name:"西班牙语"},{code:"pt-BR",name:"葡萄牙语（巴西）"},{code:"ru",name:"俄语"},{code:"it",name:"意大利语"},{code:"ar",name:"阿拉伯语"},{code:"th",name:"泰语"},{code:"vi",name:"越南语"},{code:"id",name:"印度尼西亚语"},{code:"tr",name:"土耳其语"},{code:"pl",name:"波兰语"},{code:"nl",name:"荷兰语"},{code:"uk",name:"乌克兰语"}
];
export const TARGET_TRANSLATION_LANGUAGES=TRANSLATION_LANGUAGES.filter(x=>x.code!=="auto");
export function normalizeLanguageDirection(value={}){const sourceLanguage=value.sourceLanguage||"auto",targetLanguage=value.targetLanguage||"zh-Hans";if(targetLanguage==="auto")throw new Error("目标语言不能设为自动检测");if(sourceLanguage!=="auto"&&sourceLanguage===targetLanguage)throw new Error("源语言与目标语言不能相同");return {sourceLanguage,targetLanguage};}
export function languageName(code){return TRANSLATION_LANGUAGES.find(x=>x.code===code)?.name||code;}
