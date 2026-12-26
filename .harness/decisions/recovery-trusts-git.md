---
id: recovery-trusts-git
date: 2026-12-24
change: harness-foundation
status: accepted
title: 恢复以 git 为准，不信记忆
keywords: [recovery, recover, git, interrupt, dirty-tree]
---
中断后 `harness.mjs recover` 校验账本：commit SHA 必须存在、`base..head` 必须在当前分支上、`tasks.md` 的勾选必须与账本一致。账本与 git 不符时以 git 为准修正账本。

理由：commit 在 git 里，可信；「进行中」这个状态随会话一起消失了，不可信。

后果：
- `done` 但 commit 不在分支上（rebase、reset、切错 worktree）→ 回到 `pending`，并提示「工作可能在别的分支上」。
- 进行中的任务：工作树干净 → `pending`，可直接重派；工作树有未提交改动 → `needs_confirm` 且 `blocked: true`，编排器必须停下问人（`task confirm --keep|--discard`）。
- finding 的 `kind`：`in-progress-dead | in-progress-dirty | needs-confirm | done-commit-missing | done-unchecked`。
