---
id: rejected-modify-core
date: 2026-12-24
change: harness-foundation
status: rejected
title: 否决：直接改 src/core 和官方 openspec-* 模板
keywords: [core, templates, boundary, upstream]
---
把 harness 的能力直接做进 CLI core 和官方 skill 模板。

否决理由：
- 越出边界：`src/core` 与 `openspec-*` 模板是上游契约面，所有用户都依赖；本任务的约束明确是不动它们。
- 耦合发布节奏：harness 的每次调整都要走 CLI 的发布流程，反过来 CLI 的每次改动都可能碰坏 harness。
- 替代方案已满足需求：扩展包 + `--json` 输出能做到同样的事，且升级 OpenSpec 不会冲掉 harness。
