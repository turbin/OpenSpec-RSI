---
id: todo-001
title: 示例待办：跑通 todo-queue 约定
status: done
summary: 用这条验证 issue 与 INDEX 双向一致
---
正文写细节（自由格式）。

2026-11-27 建立，2026-12-07 完成：按 AGENTS.md 约定走完一轮——frontmatter `status` 置为已完成、`issue/INDEX.md` 对应行同步、`node scripts/todo-lint.mjs --project .` 校验双向一致通过。

2026-12-24 迁移至 `.harness/tasks/`（harness D9）：状态改用 `todo|doing|done|blocked`，INDEX 同步，校验命令改为 `node .harness/harness.mjs tasks lint`。此后新待办照此办理。
