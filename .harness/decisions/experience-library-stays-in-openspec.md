---
id: experience-library-stays-in-openspec
date: 2026-12-25
change: harness-foundation
status: accepted
title: 经验库不迁移，保持 openspec/experience/；harness 只加检索入口
keywords: [experience, openspec, storage, migration, experience-loop]
---
经验库保持 `openspec/experience/` 不迁移；harness 只在自己的检索约定里指向它（3-b 已把检索加进 grill-me）。

理由：
- 经验库是 OpenSpec 生态的概念：propose 检索它、retro 写它、experience-loop 维护它。挪进 `.harness/` 会让 harness 与 experience-loop 互相依赖，还让所有知道 `openspec/experience/` 的工具和用户改口。
- 「现在库是空的所以迁移便宜」是陷阱：成本不在搬文件，而在改 experience-loop 的代码和测试。
- harness 要的只是「grill 时能查到过去的教训」，这是检索入口问题，不是存储位置问题。

后果：
- `openspec/experience/` 的读写路径（propose / retro / experience-lint）一行不改。
- 若将来确实要迁（例如 `.harness/` 成为唯一 agent 状态根），触发条件是「经验库与 harness 出现双向数据依赖」（如恢复流程需要写经验条目），不是「目录看起来不整齐」。
- 被否决的替代方案见 rejected-migrate-experience-to-harness。
