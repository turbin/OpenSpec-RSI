---
id: config-json-deferred
date: 2026-12-25
change: harness-foundation
status: accepted
title: .harness/config.json 暂不入 git，第一次需要覆盖默认值时再加
keywords: [config, config-json, defaults, load-config]
---
`.harness/config.json` 暂不提交：缺失时 `loadConfig` 返回默认值，而默认值对本仓够用（串行、`maxFixRounds: 3`）。

理由：现在提交只能得到「一份和默认值一模一样的文件」，没有信息量，还多出一个要防漂移的副本。等第一次真的需要覆盖默认值（例如打开 `orchestration.requireLedgerOnArchive`、调整修复轮数）时再提交，文件里只有差异，一眼看出配置意图。

后果：
- 「config.json 存在与否」的判定仍是 `loadConfig` 的职责，缺文件走默认值——这条路径保持现状，不删。
- 备选方案「现在就提交一份默认配置」被否决：内容与默认值逐字节相同，纯噪声。
