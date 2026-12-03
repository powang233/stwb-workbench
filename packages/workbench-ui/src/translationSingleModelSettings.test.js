import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
const settingsPage=readFileSync(new URL("./TranslationSettingsPage.jsx",import.meta.url),"utf8");
const pipeline=readFileSync(new URL("./translationPipeline.js",import.meta.url),"utf8");
const review=readFileSync(new URL("./translationQualityReview.js",import.meta.url),"utf8");
describe("single-model translation and review settings",()=>{it("defaults to reusing the translation model",()=>{expect(pipeline).toContain("reviewUseTranslationModel:true");expect(settingsPage).toContain("复用翻译模型进行审校（推荐）")});it("uses the translation endpoint when same-model review is enabled",()=>{expect(review).toContain("useTranslationModel?settings.endpoint:settings.reviewEndpoint");expect(review).toContain('taskType:"QUALITY_REVIEW"')});it("shows separate review fields only when explicitly disabled",()=>{expect(settingsPage).toContain("settings.reviewUseTranslationModel===false");expect(settingsPage).toContain("审校模型")});});
