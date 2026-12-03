# STWB Screening Core V1

纯规则、无模型训练、默认不联网的未知脚本文本筛查与符号保护核心。

## V1安全边界

- 程序确定边界，评分器只决定 `PROTECTED / ENTITY / TEXT / UNKNOWN`。
- `UNKNOWN` 默认保护，不送翻译。
- 源文本、换行、BOM和偏移纳入数据模型；输出不得覆盖源文件。
- 已实现的是可运行骨架与核心闭环，不宣称支持所有脚本语法。

## 快速运行

```bash
npm install
npm run check
npm test
npm run build
node dist/cli.js sample.txt report.json
```

## 核心接口

```ts
const doc = decodeDocument(bytes, "sample.ks");
const pkg = screenDocument(doc, { minAutoConfidence: 0.68 });
const result = applyTranslations(pkg, [
  { unitId: "T1", text: "翻译内容" }
]);
```

`ScreeningPackage` 同时保存源文、分段判定、占位符、翻译单元与诊断信息。调用方应只把 `translationUnits` 交给翻译器。

## V1尚需补齐

1. 双引号/单引号状态机与跨行字符串。
2. 标记内部属性值递归切分，而非整标签保护。
3. 人物槽的二轮序列修正。
4. 可配置规则包与项目规则持久化。
5. 标签树、变量集合、顺序与嵌套结构指纹校验。
6. 浏览器适配器与UI诊断页。

详见 `docs/V1-TASKS.md` 与 `docs/INTERFACES.md`。

## 当前推进状态（0.2骨架）

- 已通过 TypeScript 严格类型检查与编译。
- 新增ASCII引号状态扫描，识别反斜杠转义和双写引号。
- 新增命令头、属性键、赋值符和自然语言包裹符的独立保护。
- 属性值不再整行吞并，可分别提取 `name="人物"` 与 `text="正文"`。
- 新增人物属性槽、对话属性槽、`【人物】`及`「对话」`的确定性语义提示。
- 已执行端到端冒烟测试：扫描、翻译单元生成、符号保护及回填通过。
