---
id: rejected-degraded-fallback
date: 2026-12-24
change: harness-foundation
status: rejected
title: 否决：superpowers 缺失时降级运行
keywords: [superpowers, fallback, degraded, doctor, quality]
---
superpowers 不可用时，harness 退回到「没有 SDD 质量循环」的简化模式继续跑。

否决理由：
- 静默降级最危险：账本会照常显示「审查通过」，但实际没有独立审查。比直接停更糟。
- D8 明确要求无降级回退。

替代做法：`doctor` 不全绿则 `harness-apply` 拒绝启动，并明确报告缺什么。
