---
id: dual-progress-files
date: 2026-12-24
change: harness-foundation
status: accepted
title: progress.json 是机读权威，progress.md 是人读投影
keywords: [progress, ledger, projection, sdd-compatible, atomic]
---
进展是双文件：`.harness/progress.json`（机读权威，原子写，只由脚本写）+ `.harness/progress.md`（人读投影，由 JSON 生成）。

理由：agent 和脚本要可靠的结构化状态，人要能一眼读懂。让两者是同一份数据的两个视图，就不会有「JSON 说完了、MD 说没完」。

后果：
- `progress.json` 的每任务字段：`{id, status, base, head, attempts, worktree, session}`；另有 `change, runId, phase, base, tasks[], notes[], history[], updated_at`。
- `progress.md` 含与 SDD 兼容的账本行 `Task N: complete (commits <base7>..<head7>, review clean)`，以及每个任务的进展摘要和下一步。
- 状态迁移只走 `harness.mjs task start|review|complete|block|confirm`；进展摘要走 `harness.mjs note`。手改 JSON 没有任何保证。
- 两者都是运行态，git-ignore。
