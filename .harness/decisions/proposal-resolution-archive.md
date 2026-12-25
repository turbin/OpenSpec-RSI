---
id: proposal-resolution-archive
date: 2026-12-25
change: harness-foundation
status: accepted
title: 已拍板的提案保留原文：frontmatter 标 status 并回链 decision
keywords: [proposals, resolution, status, archive, decisions]
---
已拍板的提案保留原文：加 `status: accepted|rejected` frontmatter，并在文首链到对应的 decision；不删除。

理由：提案里有 decision 文件放不下的论证过程——事实表、多个选项的对比、成本/风险分析。删掉它，「当时还考虑过什么」就只剩一句结论，后续复议（推翻或重开）没有材料。保留原文 + 标状态 + 回链，既给出「现在的裁决」也保住「当时的论证」。

后果：
- `.harness/proposals/` 里两类文件并存：`status: proposed`（未拍板）与 `status: accepted|rejected`（已拍板）。
- `decisions lint` 增加提案校验：proposal 必须有合法 status；已拍板的必须回链到至少一个存在的 decision 文件。
- 备选方案「拍板后删除提案」被否决：见 rejected-delete-proposal-after-resolution。
