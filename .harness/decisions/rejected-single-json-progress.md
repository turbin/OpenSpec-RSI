---
id: rejected-single-json-progress
date: 2026-12-24
change: harness-foundation
status: rejected
title: 否决：只保留 progress.json，不做人读投影
keywords: [progress, markdown, projection, sdd]
---
进展只存 `progress.json`，需要时人自己去读 JSON。

否决理由：
- 人（以及上下文被压缩后的编排器）需要一眼看出「做到哪了、卡在哪、下一步是什么」，JSON 做不到。
- SDD 的续跑流程依赖 `progress.md` 里的 `Task N: complete (commits ...)` 行；没有投影就没有兼容点。
- 双文件的漂移风险由「MD 只能由 JSON 生成」消除，成本很低。
