---
id: directory-map-lives-in-agents-md
date: 2026-12-25
change: harness-foundation
status: accepted
title: 「按目的选目录」完整表只放 AGENTS.md，各 INDEX 头部只放一行指向
keywords: [agreements, directory, index, search, single-source]
---
「按目的选目录」的完整表与检索步骤只在仓库根 `AGENTS.md` 维护；decisions / tasks / experience 三个 INDEX 头部各放一行指向它，不复制表格。

理由：同一张表放四处必然漂移（三份 INDEX 的格式、生成方式、owner 都不同）。AGENTS.md 是 agent 开工必读，天然是「怎么找东西」的唯一入口；INDEX 的职责是列自己的条目，不是教人全局导航。

后果：
- decisions INDEX 由 `renderIndex` 生成，「How to search」节收敛为一行指向 AGENTS.md。
- tasks / experience INDEX 头部各加一行指向注释（两个 lint 都跳过 `#` 行，不破坏逐列比对）。
- 备选方案「三个 INDEX 头部各复制完整表」被否决：三处维护，改一次漏两处。
