---
id: brief-from-instructions-json
date: 2026-12-24
change: harness-foundation
status: accepted
title: 简报由 instructions apply --json 生成，不解析 Markdown 猜任务
keywords: [brief, instructions, tasks-md, scenarios, relevance]
---
派发简报由 `harness.mjs brief <id>` 读 `openspec instructions apply --change X --json` 生成：任务原文、它必须满足的 spec 场景、约束它的 design 片段、全局约束。

理由：`tasks.md` 的行号和任务 id 以 CLI 输出为准；自己解析 Markdown 会和 CLI 的计数漂移（每层 `- [ ]` 都算）。

后果：
- 写入 `.harness/runs/<run-id>/task-<id>-brief.md`，账本里记下路径。
- 场景相关性用加权词重叠判定（反引号/kebab/路径词权重 3，≥4 字符的非停用词权重 1），阈值 ≥ 3，最多取 4 个需求组；实现者不用读全部 spec delta。
- Step 级勾选只出现在简报里。
- 代价：相关性是启发式的；阈值需要随真实 change 校准。
