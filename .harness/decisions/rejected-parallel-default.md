---
id: rejected-parallel-default
date: 2026-12-24
change: harness-foundation
status: rejected
title: 否决：默认并行派发多个实现者
keywords: [parallel, throughput, worktree, merge, quality]
---
为了吞吐，默认同时派发多个实现者。

否决理由：
- 本仓写集重叠严重，合并冲突和上下文污染的成本高于并行省下的时间。
- superpowers SDD 明确规定不同时派发两个实现者；默认并行等于一开始就和要集成的质量循环对着干。
- 并行的前提（可并行的任务划分、worktree 隔离、串行集成）需要在每个 change 的 design.md 里逐次论证，不能是默认值。

保留的余地：见 quality-over-speed——声明了并行安全的 change 可以显式开启。
