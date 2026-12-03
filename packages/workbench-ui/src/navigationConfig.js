export const PERSONAL_NAV=["新手教程","翻译服务","快速文本","核心筛查与多文件项目","处理问题","翻译任务","检查导出"];
export const PROFESSIONAL_NAV=["新手教程","项目总览","自动化中心","翻译服务","多文件项目","核心筛查","审核队列","待复核决策","文件与结构","规则与知识包","人物术语库","版本历史","翻译任务","任务队列","数据接入","检查导出"];
export function navigationForMode(mode){return mode==="专业"?PROFESSIONAL_NAV:PERSONAL_NAV;}