---
id: task-state-machine
date: 2026-12-24
change: harness-foundation
status: accepted
title: 任务状态机：done 只能经 needs_review 到达，base 在首次派发时记录
keywords: [state-machine, transitions, base, attempts, needs-confirm]
---
任务状态：`pending → in_progress → needs_review → done`；`in_progress → done` 被禁止。旁路状态 `blocked`（外部依赖卡住）和 `needs_confirm`（恢复时发现未提交改动，等人工裁决）。

理由：「完成」的含义是「实现已被独立审查过」。允许 in_progress 直接到 done，等于允许实现者自己宣布完成。

后果：
- `base` 在进入 `in_progress` 时自动记录：从 `pending`/`blocked` 进入是新一轮派发，取当前 HEAD；从 `needs_review`/`needs_confirm` 进入是同一轮的修复回合，沿用原 base——账本的 `base..head` 因此覆盖该任务全部 commit。
- `attempts` 在每次进入 `in_progress` 时 +1（首派、重派、修复回合都算）。
- 回到 `pending` 清空 `base`/`head`。
- `done` 是终态，唯一出口是恢复校验发现 commit 不在分支上时的系统纠错。
