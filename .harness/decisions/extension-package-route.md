---
id: extension-package-route
date: 2026-12-24
change: harness-foundation
status: accepted
title: harness 以可安装扩展包交付，不改 src/core 与官方模板
keywords: [extension, install, boundary, dogfood]
---
harness 作为纯扩展包（`extensions/harness/` + `install.mjs`）交付，并在本仓 dogfood；不修改 `src/core/`，不修改任何 `openspec-*` 官方模板。

理由：harness 是上游之外的编排层。进 core 意味着和 CLI 的发布节奏、测试面、公共 API 绑死；进模板意味着替所有用户预设工作流。

后果：
- 升级 OpenSpec 不会冲掉 harness，harness 坏了也不影响 CLI。
- 代价：只能用 CLI 的公开输出（`--json`）与文件约定对接，不能依赖内部模块。
