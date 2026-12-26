---
id: rejected-step-checkboxes-in-tasks-md
date: 2026-12-24
change: harness-foundation
status: rejected
title: 否决：在 tasks.md 里写 Step 级复选框
keywords: [tasks-md, checkbox, step, progress-count, openspec]
---
在 `openspec/changes/<name>/tasks.md` 的任务下面嵌套 `- [ ]` 步骤，用来跟踪更细的进度。

否决理由：OpenSpec 对每一层的 `- [ ]` 都计数。步骤级复选框会让进度比例失真，并让「remaining === 0」永远达不到。另外 `tasks.md` 的勾选是按行锚定的编辑，多个写者会互相错位。

替代做法：步骤级勾只出现在 `.harness/runs/` 的简报里；`tasks.md` 只由编排器一个人写。
