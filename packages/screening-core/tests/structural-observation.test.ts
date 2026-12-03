import {describe,expect,it} from "vitest";import {observeDocumentStructure} from "../src/index.js";
const sample=`#say 美桜,
「神鳳先輩、言われていた書類おわりましたー」

#voice 杏=an10000
#say 杏,
「はいはい、お疲れさまー。
　えっと、じゃあ次は何をしてもらおうかな？」

#face file=image/fsu/se103`;
describe("structural observation",()=>{
 it("records cross-line facts without assigning semantic roles",()=>{const items=observeDocumentStructure("d",sample);const say=items.filter(x=>x.commandToken==="#say");expect(say).toHaveLength(2);expect(say[0]).toMatchObject({slotKind:"positional",slotIndex:0,value:"美桜",valueShape:"SHORT_LANGUAGE_TOKEN",delimiterAfter:",",nextLineShape:"OPEN_QUOTE_TEXT",nextBlockShape:"SINGLE_LINE_TEXT"});expect(say[1]).toMatchObject({value:"杏",nextBlockShape:"MULTILINE_DIALOGUE"});expect(items.every(x=>!("role" in x))).toBe(true);});
 it("keeps named key/value observations factual",()=>{const items=observeDocumentStructure("d",sample);const voice=items.find(x=>x.commandToken==="#voice")!;expect(voice).toMatchObject({slotKind:"named",slotName:"杏",slotNameMode:"DYNAMIC_KEY",value:"an10000",valueShape:"IDENT"});const face=items.find(x=>x.commandToken==="#face")!;expect(face).toMatchObject({slotName:"file",value:"image/fsu/se103",valueShape:"RESOURCE"});});
});
