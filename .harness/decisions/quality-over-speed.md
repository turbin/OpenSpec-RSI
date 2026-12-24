---
id: quality-over-speed
date: 2026-12-24
change: harness-foundation
status: accepted
title: 多 agent 编排以质量与上下文隔离为先，不以并行吞吐为先
keywords: [multi-agent, orchestration, serial, quality]
---
多 agent 的收益来自「新鲜上下文 + 独立审查」，不是来自并行提速；所以默认串行，一次只跑一个实现者。

理由：本仓的写集高度重叠（`src/core`、`test/`），并行写同一棵树的合并成本和上下文污染会吃掉并行省下的时间；而「实现者不自审」带来的质量提升是实打实的。

后果：
- 默认串行。只有在 design.md / tasks.md 明确声明任务并行安全、且 `.harness/config.json` 的 `orchestration.parallel` 为 true 时才并行，且每个实现者独占一个 git worktree，最后串行集成。
- 与 superpowers SDD 的「never dispatch two implementers in parallel」一致。
