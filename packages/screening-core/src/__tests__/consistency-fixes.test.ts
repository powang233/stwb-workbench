import {describe,expect,it} from "vitest";
import {hasCommandContext} from "../command-context.js";
import {resourceLikeRegex,pathOrResourceNameRegex} from "../resource-patterns.js";

describe("screening consistency fixes",()=>{
  it("uses one generic resource vocabulary",()=>{
    for(const value of ["image.webp","voice.flac","movie.mp4","font.otf","script.tjs"]){
      expect(resourceLikeRegex().test(value)).toBe(true);
      expect(pathOrResourceNameRegex().test(value)).toBe(true);
    }
  });
  it("does not suppress prose merely mentioning key=value",()=>{
    expect(hasCommandContext("表示名は name=Alice に変更してください。" )).toBe(false);
    expect(hasCommandContext("name=Alice")).toBe(true);
    expect(hasCommandContext("@message text=こんにちは")).toBe(true);
  });
});
