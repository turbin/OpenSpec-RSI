---
id: grill-me-self-contained
date: 2026-12-24
change: harness-foundation
status: accepted
title: grill-me 自带 status→instructions 循环，不改动 propose
keywords: [grill-me, propose, template, instructions, boundary]
---
`grill-me` 是独立 skill：自己走 `openspec status --json` → `openspec instructions <artifact> --json` → 写入 `resolvedOutputPath` 的循环；`openspec-propose` skill 与 CLI 的 propose 命令一行不改。

理由：`propose` 是官方交付面，改它等于让上游的每个版本都要兼容一个本仓的变体；而 grill 的差别只在「写之前先问」，产出格式没有理由不同。

后果：
- grill-me 的产出与 propose 逐字节同构，能过同一个 `openspec validate`。
- 模板不硬编码：以 `instructions --json` 返回的 `template` 和 `instruction` 为准，模板变了 grill-me 自动跟上。
- 代价：grill-me 依赖 `instructions` 的输出结构，该结构变了需要跟着改。
