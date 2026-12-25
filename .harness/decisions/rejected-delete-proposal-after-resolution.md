---
id: rejected-delete-proposal-after-resolution
date: 2026-12-25
change: harness-foundation
status: rejected
title: 否决：拍板后删除提案文件，只留 decision
keywords: [proposals, resolution, delete, archive]
---
提案一旦拍板就从 `.harness/proposals/` 删除，结论只保留在 `.harness/decisions/`。

否决理由：
- 提案正文承载 decision 放不下的论证过程（事实表、选项对比、成本/风险分析），删除即丢失「当时考虑过什么」。
- 目录职责被打乱：proposals 变成「只装未决提案」的临时目录，但提案的论证和 decision 一样是稳定资产，值得随 git 收敛。
- 采纳的替代方案：保留原文 + `status` frontmatter + 文首回链，见 proposal-resolution-archive。
