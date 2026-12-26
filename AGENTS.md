## 待办队列（.harness/tasks/）
每次开工前先读 `.harness/tasks/INDEX.md`，把状态≠`done` 的待办列给用户选继续哪些；
做完一条就更新 `.harness/tasks/<id>.md` 的 frontmatter 状态（`todo|doing|done|blocked`），并同步 `.harness/tasks/INDEX.md` 对应行
（改完跑 `node .harness/harness.mjs tasks lint` 确认一致）。

## 控制面（.harness/）
- 规划前先问后写：`/grill-me <change>`（产出与 `propose` 同格式的 proposal / specs / design / tasks）。
- 执行 change：`/harness-apply <change>`（superpowers SDD 质量循环 + harness 账本）。中断后先 `node .harness/harness.mjs recover`，它报 `blocked: true` 就停下问人。
- 跨 change 的工程决策和被否决的备选方案进 `.harness/decisions/`（`node .harness/harness.mjs decisions add|index|search`）；change 内部的决策留在它的 `design.md`。
- 环境自检：`node .harness/harness.mjs doctor`。
