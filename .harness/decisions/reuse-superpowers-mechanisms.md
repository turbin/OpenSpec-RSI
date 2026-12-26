---
id: reuse-superpowers-mechanisms
date: 2026-12-24
change: harness-foundation
status: accepted
title: superpowers 已有的机制直接复用，不重写
keywords: [superpowers, sdd, dedupe, review, fix-loop]
---
superpowers（SDD）已经提供实现者/审查者提示模板、review-package、fix loop、final review、模型选择——harness 一律复用，不另写一套。

理由：两套并行的质量流程会漂移，而且 agent 不知道该信哪个。

后果：
- `harness-apply` skill 只补 SDD 缺的三样：由 OpenSpec 上下文生成的任务简报、git 校验的账本、以 git 为准的恢复。
- 审查/修复循环的规则以 SDD 的 SKILL.md 与 references 为准；harness 只记录状态和轮次。
- SDD 的进度账本在它自己的工作区（`.superpowers/sdd/<plan>/progress.md`），harness 的 `progress.md` 是另一份投影，不互相写入。
