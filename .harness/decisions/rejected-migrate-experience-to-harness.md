---
id: rejected-migrate-experience-to-harness
date: 2026-12-25
change: harness-foundation
status: rejected
title: 否决：把经验库迁到 .harness/experience/（含双写/软链变体）
keywords: [experience, harness, migration, symlink, experience-loop]
---
把经验库从 `openspec/experience/` 迁到 `.harness/experience/`，或采用双写 / 软链过渡。

否决理由：
- 迁移要改 experience-loop 的两个脚本 + lint + 安装器 + 对应测试，再改 propose / retro 的读写路径——为一个「库目前是空的」的时刻付这笔成本不划算。
- experience-loop 是已上线且有测试的扩展；`openspec/` 是 OpenSpec 的标准目录，别的工具和使用者会去那里找。
- 双写 / 软链立刻制造两份事实：要么漂移，要么被 `fingerprint.mjs` 直接拒绝（git 跟踪的符号链接）。
- 采纳的替代方案：不迁，harness 只加检索入口，见 experience-library-stays-in-openspec。
