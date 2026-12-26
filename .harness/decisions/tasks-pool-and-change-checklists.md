---
id: tasks-pool-and-change-checklists
date: 2026-12-24
change: harness-foundation
status: accepted
title: 待办池在 .harness/tasks，change 清单留在 tasks.md，派发简报进 .harness/runs
keywords: [tasks, tasks-md, runs, layout, migration]
---
三层任务各归其位：待办池在 `.harness/tasks/`，change 的实施清单在 `openspec/changes/<name>/tasks.md`，每次派发的简报在 `.harness/runs/`。三者的生命周期和读者都不同，不要混。
- `.harness/tasks/`：跨 change 的持久待办池（由 `issue/` 迁移而来），状态 `todo|doing|done|blocked`。它是「以后可能做的事」。
- `openspec/changes/<name>/tasks.md`：change 内的实施清单，由 OpenSpec 管理，是进度的唯一事实源。它是「这个 change 承诺要做的事」。
- `.harness/runs/<run-id>/task-N-brief.md`：每次派发的简报，本机运行态，不进 git。它是「这一次派发给 agent 的话」。

理由：这三者分别是「以后可能做的事」「这个 change 承诺要做的事」「这一次派发给 agent 的话」。

后果：
- `tasks.md` 里禁止出现 Step 级 `- [ ]`（OpenSpec 每一层都计数）；步骤级勾选只能出现在简报里。
- `issue/`、`scripts/todo-lint.mjs`、`test/todo-lint.test.ts` 删除；规则迁到 `lib/tasks.mjs`，状态值从中文四态改为英文四态。
