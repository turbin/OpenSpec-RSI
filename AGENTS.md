## 待办队列（.harness/tasks/）
每次开工前先读 `.harness/tasks/INDEX.md`，把状态≠`done` 的待办列给用户选继续哪些；
做完一条就更新 `.harness/tasks/<id>.md` 的 frontmatter 状态（`todo|doing|done|blocked`），并同步 `.harness/tasks/INDEX.md` 对应行
（改完跑 `node .harness/harness.mjs tasks lint` 确认一致）。

## 控制面（.harness/）
- 规划前先问后写：`/grill-me <change>`（产出与 `propose` 同格式的 proposal / specs / design / tasks）。
- 执行 change：`/harness-apply <change>`（superpowers SDD 质量循环 + harness 账本）。中断后先 `node .harness/harness.mjs recover`，它报 `blocked: true` 就停下问人。
- 跨 change 的工程决策和被否决的备选方案进 `.harness/decisions/`（`node .harness/harness.mjs decisions add|index|search`）；change 内部的决策留在它的 `design.md`。
- 环境自检：`node .harness/harness.mjs doctor`。

## 按目的选目录（完整表只放这里；各 INDEX 头部只有一行指向，见决议 directory-map-lives-in-agents-md）

| 想知道什么 | 去哪找 | git |
| --- | --- | --- |
| 「为什么这样设计 / 为什么不用 X」 | `.harness/decisions/` | 跟踪 |
| 「还有哪些没定下来 / 某项当时考虑过什么」 | `.harness/proposals/`（未拍板的标 `proposed`；已拍板的保留原文、标 `status` 并回链 decisions） | 跟踪 |
| 「以后可能要做的事」 | `.harness/tasks/` | 跟踪 |
| 「某个 change 做了什么」 | `openspec/changes/<name>/` 或 `archive/` | 跟踪 |
| 「系统当前应满足的行为」 | `openspec/specs/<capability>/spec.md` | 跟踪 |
| 「过去踩过什么坑」 | `openspec/experience/` | 跟踪 |
| 「一次 run 派发了什么、审查包在哪」 | `.harness/runs/<run-id>/` | 不跟踪 |
| 「进行到哪了」 | `.harness/progress.md` | 不跟踪 |

检索约定（不要全仓 grep）：
1. 先判断问题类型，按上表选目录。
2. decisions 用 `node .harness/harness.mjs decisions search <词>`（匹配 id / title / keywords / change）。
3. 其余目录按 keywords / tags 列 grep，例如 `grep -l "ledger" .harness/decisions/*.md`。
4. 都找不到 → 结论可能还不存在，去 `.harness/proposals/` 看；再没有就问人。
