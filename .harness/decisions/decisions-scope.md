---
id: decisions-scope
date: 2026-12-24
change: harness-foundation
status: accepted
title: decisions/ 只收跨 change 的工程决策和被否决的备选方案
keywords: [decisions, scope, design-md, rejected-alternatives]
---
`.harness/decisions/` 只收两类：① 跨 change 生效的工程决策；② 被否决的备选方案及其理由。单个 change 内部的决策留在它的 `design.md`。

理由：如果每个 change 的每个取舍都进档案，档案会变成第二份 design.md 的合集，信噪比归零。

后果：
- 一个文件 = 一条可以独立回退的决策。一次 grill 通常产出 3–8 条。
- frontmatter 的 `change:` 回链到提出它的 change；被否决方案的文件名以 `rejected-` 开头、`status: rejected`，且必须写否决理由（lint 强制）。
- 判断口径：这条决策在它的 change 归档之后还成立吗？不成立 → design.md。
