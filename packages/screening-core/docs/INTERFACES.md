# V1接口设计

## 核心边界

### 输入适配器
`decodeDocument(bytes, sourceName?) -> SourceDocument`

负责字节、编码、BOM和换行元数据；不做筛查。

### 筛查管线
`screenDocument(document, options?) -> ScreeningPackage`

负责词法扫描、硬保护、统计、分段、评分和占位。不得执行翻译，也不得写文件。

### 翻译边界
调用方只能读取 `package.translationUnits`。每个单元包含稳定ID、源文、类别、角色以及有限上下文。

### 回填验证
`applyTranslations(package, translations) -> ValidationResult`

进行翻译占位替换、保护项恢复和基础校验。后续M9在这里接入结构指纹校验。

## 扩展接口（V1实现过程中加入）

```ts
export interface RulePack {
  id: string;
  version: string;
  detect(input: DetectionContext): RuleEvidence[];
}

export interface RuleEvidence {
  start: number;
  end: number;
  proposedLabel: "PROTECTED" | "ENTITY" | "TEXT";
  role?: string;
  weight: number;
  hard: boolean;
  reason: string;
}

export interface StructureValidator {
  fingerprint(text: string): StructureFingerprint;
  compare(before: StructureFingerprint, after: StructureFingerprint): string[];
}
```

约束：规则包可增加证据；只有明确声明为硬规则的解析器规则才能创建硬保护。统计规则不得覆盖已有硬保护。
