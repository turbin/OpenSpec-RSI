---
id: decisions-index-summary-only
date: 2026-12-24
change: harness-foundation
status: accepted
title: decisions/INDEX.md 只放时间线、一行摘要和关键词
keywords: [decisions, index, search, summary]
---
`decisions/INDEX.md` 只有三块：时间线表（date / id / status / change / title / keywords）、每文件一行摘要、「怎么找」指引。不放决策正文。

理由：索引里放正文就有两份事实，必然漂移；而且索引会随决策数量线性变长，最后没人读。

后果：
- INDEX 完全由 `harness.mjs decisions index` 生成，`decisions lint` 用同一个函数重算并逐字节比对，手改会被抓。
- 摘要取正文第一个非标题行，所以每条决策的第一句必须能独立读懂。
- 要知道「为什么不用 X」：`decisions search` 或按 keywords grep。
