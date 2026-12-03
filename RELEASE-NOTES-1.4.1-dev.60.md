# 1.4.1-dev.60

- 新增 verify:environment，检查 Node 支持范围和必要运行时能力。
- 新增 cache:prepare，在可联网机器准备项目专用 npm 离线缓存。
- 新增 install:offline，使用缓存执行 npm ci --offline。
- 新增 verify:preflight，统一执行环境、workspace 和 registry 诊断。
- 新增 INSTALLATION.md，给出在线及离线安装流程。
- .gitignore 排除 .npm-cache 与 verify-results。
