---
id: rejected-task-brief-reuse
date: 2026-12-24
change: harness-foundation
status: rejected
title: 否决：复用 superpowers 的 task-brief 脚本生成简报
keywords: [task-brief, brief, tasks-md, checkbox, sdd]
---
直接用 superpowers v7.1.0 的 `scripts/task-brief` 生成派发简报，不自己写转换器。

否决理由（实测）：`task-brief` 解析的是 `## Task N:` 标题；OpenSpec 的 `tasks.md` 是 `- [ ] N.M 描述` 复选框，没有任务标题。对真实的 change 运行，结果为 `no task headings found`，exit 3。

后果：自写 `lib/brief.mjs`，以 `openspec instructions apply --json` 为输入。SDD 的其余机制（提示模板、review-package、fix loop、final review）仍然复用，见 reuse-superpowers-mechanisms。
