# .harness/tasks/INDEX.md — 一行一条，与 .harness/tasks/*.md 双向一致（node .harness/harness.mjs tasks lint 校验）
# 格式：| <id> | <title> | <status> | <summary> |
# 状态取值：todo / doing / done / blocked；按 id 排序；summary 逐字取自 frontmatter。
# 「按目的选目录」完整表只放仓库根 AGENTS.md；本索引不重复该表。

| todo-001 | 示例待办：跑通 todo-queue 约定 | done | 用这条验证 issue 与 INDEX 双向一致 |
| todo-002 | 试跑 tdd-e2e 并评估 agent 修复 loop | done | v1 落地后验证门禁，记录真实 change 是否需要人工唤起 agent 继续修复 |
