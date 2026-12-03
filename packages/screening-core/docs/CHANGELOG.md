# Changelog

## 0.2.0-core

- 修复严格TypeScript编译错误。
- 增加`detectors/strings.ts`字符串和命令语法检测器。
- 支持被转义引号与双写引号的边界扫描。
- 将命令头、属性键、赋值符、字符串定界符拆为独立硬保护区段。
- 增加人物、术语、对话和普通文本属性槽提示。
- 将`【人物】`、`「对话」`等包裹符与内部语言内容分离。
- 扩充端到端核心测试。

## 已知限制

- 尚未完成跨行三引号和语言特定原始字符串。
- 尚未完成父子区间树，重叠规则仍采用优先级消解。
- 尚未完成二轮人物槽统计修正和完整结构指纹。

## 0.3.0-core

- 新增无模型人物槽二轮修正，要求同文件至少出现两组“短实体→自然语言句”证据。
- 新增结构指纹，按顺序比较转义、变量、标签、格式码、属性键和运算符。
- 回填后若翻译新增、删除或改变脚本结构，验证器失败关闭。
- 新增人物槽与结构注入测试。

## 0.4.0-core

- 移除核心保护模块对 `node:crypto` 的依赖，改为浏览器可运行的随机命名空间和FNV-1a完整性校验。
- 新增标记语言细粒度扫描器：保护标签、属性键、赋值符和引号，同时暴露可翻译属性值。
- 增加 `title/alt/label/caption/tooltip/placeholder` 文本属性槽。
- 核心包声明 `sideEffects: false`，便于插件构建工具裁剪。

## 0.5.0-core

- 新增数据化项目规则：命令前缀、人物属性键、文本属性键和术语属性键。
- 项目配置不接受可执行正则表达式，只接受经过字符白名单验证的词元，降低规则注入和灾难性回溯风险。
- 自动发现重复命令前缀并输出 `discoveredProfile`；候选规则不会在当前扫描中反向修改结果，需显式保存后在下次加载。
- 项目规则仅增加结构证据，不能覆盖变量、转义、标签等硬保护。

## 0.6.0-core

- 增加规则状态：DISCOVERED、REVIEWED、ENABLED、DISABLED、REJECTED。
- 自动发现规则附带最多5条证据样本、一致性评分和置信度；候选不再只有出现次数。
- 新增项目配置JSON解析、严格验证、确定性导出和版本检查。
- 默认只执行REVIEWED或ENABLED规则；自动发现结果始终为DISCOVERED，不会自动改变筛查结果。
- 新增诊断报告：类别数量、保护类型、判定依据、UNKNOWN样本、规则候选和消息。
- CLI支持 `--profile` 导入和 `--export-profile` 导出。

## 0.7.0-core

- 新增多文件项目分析 `analyzeProject`，统一汇总文件级筛查结果。
- 跨文件合并规则证据、样本和加权置信度；自动发现规则仍保持DISCOVERED状态。
- 新增规则冲突检测：同一属性键被赋予人物、正文或术语等互斥语义时，相关规则自动DISABLED。
- 输出启用项目规则前后的翻译单元和UNKNOWN变化，支持审核界面预览规则影响。
- 输出项目总文件数、区段数、翻译单元数和UNKNOWN数量。

## 0.8.0-performance

- 分段器由每段线性查找硬区段改为排序后双指针扫描，核心分配阶段由 O(S×H) 降为 O(S+H)。
- 回填由对全文反复 `replace` 改为单遍占位符扫描和一次 `join`。
- 项目规则发现改为增量累加器，不再将所有文件文本拼接成一个巨型字符串。
- 无损分段校验改为可选的偏移连续性验证，不再重拼全文。
- 新增字符数、分段数和硬保护区段数资源预算，超限时失败关闭。
- 新增大文本基准入口 `npm run benchmark -- 100000`。

## 0.9.0-low-memory

- 新增 summary、translation、diagnostic、debug 四种输出模式；默认 translation 不再保留全部区段和源文本。
- ScreeningPackage增加紧凑统计，诊断报告和项目指标无需依赖详细区段数组。
- 结构指纹复用首次硬结构扫描结果，避免为指纹重新词法分析和规则扫描全文。
- 项目分析改为逐文件基线/应用处理；默认不保留各文件完整package。
- 新增AbortSignal取消和阶段进度回调，分类循环定期检查取消状态。
- 人物槽二轮修正使用ID索引，避免反复线性find。

## 0.10.0-compact-scan

- Token不再保存raw子字符串，只保存kind/start/end；需要内容时从源文本按偏移读取。
- 词法无损验证改为偏移连续性检查，不再重新拼接全部Token文本。
- 配对和硬规则检测改为按偏移读取符号，降低高Token密度文本的字符串对象数量。
- 新增screenDocumentAsync协作式入口，以及可安装到Web Worker的消息协议适配器。
- Worker结果只使用可结构化克隆的数据，不向Worker传递回调或AbortSignal。

## 0.10.1-regression

- 修复Unicode空白导致的词法死循环：外层使用Unicode `\s` 判断，而内层只消费ASCII空白，遇到全角空格U+3000时索引不前进并持续分配Token，最终触发堆内存崩溃。
- 空白扫描现在至少前进一个代码单元，并连续消费除换行外的Unicode空白。
- 新增全角空格和混合脚本结构回归测试。

## 0.11.0-real-script-rules

- 新增 `#say 人物,「对话」`确定性参数槽，人物与对话分别提取。
- 新增 `*#command`组合命令头和 `*label|`标签行保护。
- 项目规则发现支持高一致性的裸命令词元，如重复出现的textbox。
- 新增旁白续行修正：以顿号、逗号或冒号结尾且下一行为完整自然语言句时，提高当前行TEXT评分。

## 0.12.0-containers

- 新增parameter结构类型；普通前缀命令及组合命令的剩余行内参数默认保护。
- 已启用的裸命令规则会同时保护命令参数，但#say保留其人物和对话可提取槽位。
- 为#say建立人物范围和对话容器范围；字面量\\n只作为保护节点，不终止同一对话范围。
- 对话容器内被转义符切开的前后文本均继承DIALOGUE角色。

- 结构指纹不再纳入项目规则生成的operator/attribute-key/parameter节点；这些节点由占位符完整性保护，指纹专注检测译文新增或破坏变量、标记、转义和格式码。

## 0.13.0-knowledge-packs

- 新增声明式知识包目录，覆盖通用视觉小说、Ren'Py、Kirikiri/KAG、Python、JavaScript/TypeScript、JSON-like和通用标记语言结构。
- 知识包只描述扩展名、注释、字符串、容器、块起始词、语句词元和候选可翻译属性，不携带可执行代码或任意正则。
- 支持按文件扩展名自动选择，也支持显式启用包；筛查结果记录实际选择，便于诊断和审计。
- 具体引擎知识从通用词法核心分离，为后续将现有硬编码命令迁移到数据包提供基础。

## 0.14.0-knowledge-executor

- 新增封闭式声明模板执行器：protect-rest与speaker-dialogue；知识包不能提供正则或代码。
- 将#say人物/对话槽、纯控制命令参数和textbox结构从核心检测器迁移到vn-generic知识包。
- 核心script-lines检测器只保留组合前缀和标签形状，不再理解具体命令名称。
- 无扩展名时，普通保护模板需要至少两条证据；具有完整命令、人物槽、分隔符和成对引号的强结构对话模板可凭单条完整证据加载。
- ScreeningPackage记录知识包证据，便于诊断具体哪条模板生效。

- 知识包可能用外层parameter覆盖内层格式码，因此源结构指纹独立按通用核心重建，确保与回填后的验证口径一致。

## 0.15.0-template-discovery

- 新增命令模板发现器：按命令词元和参数数量聚类，输出证据、样本、置信度与槽位建议。
- 参数槽支持NUMBER、PATH、IDENTIFIER、SHORT_LANGUAGE、LANGUAGE_TEXT、MIXED等封闭形状。
- 根据包装符、开放度、重复值集合和形状一致率建议PROTECTED、SPEAKER或TEXT，但始终保持DISCOVERED状态。
- 扩充数据知识目录：C/C++、C#/Java/Kotlin、Lua、Shell及YAML/TOML/INI；仍不允许知识包携带代码或正则。

## 0.16.0-template-review

- 新增模板审核闭环：DISCOVERED候选可标记REVIEWED、ENABLED、DISABLED或REJECTED。
- 审核模板可导出为不可执行的项目知识包；支持人工修订槽位角色。
- 新增与内置知识包的模板冲突检测。
- 新增启用前后影响预览，输出翻译单元、UNKNOWN、保护项变化及前100个分类变化区段。
- 预览使用空知识目录和项目包分别执行，避免默认知识包污染对照组。

## 0.17.0-project-versioning

- 新增多文件模板合并：记录文件数、文件覆盖率和全项目证据，单文件证据按20次封顶后参与置信度。
- 新增版本化项目知识包：revision、createdAt、sourceSummary和稳定内容哈希。
- 新增知识包完整性验证，人工修改内容后哈希会失效。
- 新增模板漂移检查：STABLE、WEAKENED、DRIFTED、MISSING，并输出汇总。
- 项目模板按文件覆盖率优先排序，避免单个超大文件支配审核队列。

## 0.18.0-safe-review-queue

- 新增严格知识包加载：校验版本、创建时间、内容哈希、模板类型、词元、包装符和扩展名。
- 禁止同一知识包内重复模板，并报告#bg/#bgm等前缀重叠风险。
- 新增统一审核队列，整合候选、冲突、影响预览和漂移，输出LOW/MEDIUM/HIGH风险及标准动作。
- 新增安全执行策略：DRIFTED和MISSING模板默认暂停；STABLE与WEAKENED可保留，后者在审核队列中要求确认。
- 审核队列按风险优先排序，插件可直接消费ACCEPT、PAUSE、REJECT和VIEW_IMPACT动作。

## 0.19.0-project-state

- 新增审核决策日志：记录审核项、动作、决策人、时间、理由和项目内容哈希。
- 项目内容变化后，旧决策自动归入stale，不会继续作用于新扫描结果。
- 新增项目状态机：UNSCANNED、NEEDS_REVIEW、READY、DRIFTED、BLOCKED。
- 新增知识包修订差异：added、removed、changed，并支持从历史修订回滚。
- 审核队列可附加持久化决策，只有所有高风险项已处理且无未决项时进入READY。

## 0.20.0-incremental-project

- 新增文件级内容哈希和模板快照，区分added、changed、removed与unchanged文件。
- 增量分析只重新运行新增和变化文件，未变化文件直接复用模板发现报告。
- 新增命令模板到文件的反向索引，并计算受影响模板集合。
- 审核队列增量更新时只使受影响模板的决策失效，未受影响决策继续保留。
- 输出reusedFiles和reanalyzedFiles，便于插件显示实际增量收益。

## 0.21.0-unknown-review

- 新增UNKNOWN逐项审核报告，包含区段、原文、偏移、前后文、归一形状和可用动作。
- 新增UNKNOWN聚类，日期与数字归一后可按结构批量审核。
- 新增SEGMENT、EXACT_TEXT和NORMALIZED_SHAPE三种人工覆盖作用域。
- 支持将UNKNOWN人工指定为旁白、对话、UI、自由文本、人物、术语、保护或继续UNKNOWN。
- 新增覆盖影响预览，且预览不会修改原始分段；筛查结果记录实际生效的人工规则ID。

## 0.22.0-unknown-queue

- 将UNKNOWN_ITEM与UNKNOWN_CLUSTER接入统一审核队列，可与模板候选、冲突和漂移队列合并。
- UNKNOWN审核项提供CLASSIFY_UNKNOWN、PROTECT_UNKNOWN、KEEP_UNKNOWN和VIEW_IMPACT标准动作。
- 新增UNKNOWN风险分级，按聚类规模和文本长度评估LOW、MEDIUM或HIGH。
- 新增审核项到UnknownOverrideRule的安全转换，支持SEGMENT、EXACT_TEXT和NORMALIZED_SHAPE。
- 禁止聚类审核项直接生成单区段规则，避免作用域与证据对象不一致。
