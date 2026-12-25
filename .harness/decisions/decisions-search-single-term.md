---
id: decisions-search-single-term
date: 2026-12-25
change: harness-foundation
status: accepted
title: decisions search 暂不加强为多词 AND（<100 条不过早优化）
keywords: [decisions, search, keywords, grep, optimization]
---
`decisions search` 保持现在的单关键词子串匹配（大小写不敏感），不实现多词 AND。

理由：条目少于 100 时，grep 的心智模型更清楚——检索约定里本来就教了「按 keywords 列 grep」；为几十个文件加索引/查询语法是过早优化。等条目数让子串匹配真的难用（噪音多到要翻页）再议。

后果：
- `decisions search <词>` 与 `grep -l "<词>" .harness/decisions/*.md` 两条路并存，约定不变。
- 重新打开的触发条件：条目规模或检索需求变化，而不是「功能看起来简单」。
