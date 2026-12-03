# 安装与验证

## 在线安装

```bash
cp .npmrc.example .npmrc
npm run verify:preflight
npm ci
npm run verify:project
```

## 受限网络或离线安装

在可访问 npm registry 的机器执行：

```bash
STWB_NPM_REGISTRY=https://registry.npmjs.org/ npm run cache:prepare
```

将项目目录与 `.npm-cache` 一并复制到目标机器，然后执行：

```bash
npm run install:offline
npm run verify:project
```

`cache:prepare` 使用完整 `npm ci` 填充缓存并写入 `stwb-cache-manifest.json`。缓存与操作系统、CPU 架构、Node 主版本可能相关，不应跨差异过大的环境复用。
