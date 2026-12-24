---
id: decisions-dir-fixed
date: 2026-12-24
change: harness-foundation
status: accepted
title: .harness/decisions/ 固定在代码仓根，不可配置
keywords: [decisions, layout, repo-root, config]
---
`.harness/decisions/` 的位置固定为 `<代码仓根>/.harness/decisions/`，`config.json` 不能改它（改了 `loadConfig` 直接报 `config-invalid`）。

理由：决策档案的价值在于「大家知道去哪找」。可配置意味着每个仓可能在不同的位置，检索和 lint 都要重新发现。

后果：
- `config.json` 的 guidance 只是建议，目录布局是硬约束。
- 想换位置只能改代码，不能改配置——这是有意的摩擦。
