---
id: rejected-ci-docs-md-positive-entries
date: 2026-12-28
change: harness-foundation
status: rejected
title: 否决：用正向条目让 .harness/**、.agents/** 的 .md 触发 CI 测试
keywords: [ci, docs-only, positive-entries, workflow, predicate]
---
给 CI `code` 过滤器加 `.harness/**`、`.agents/**` 正向条目（或拆成独立 filter 再合取），让这两个目录的 `.md` 触发测试。

否决理由：
- 失败史：正向条目与 `code` 形成 AND 合取，令 `code` 恒 false，全部测试被跳过。
- 正确形态是纯排除清单：从文档排除（last-match-wins）里拿出这两个目录，让其中的 `.md` 计入 code；嵌套 `.md` 本来就计入 code，无需正向条目。见 ci-docs-md-pure-exclusion。
- 确切形态由 `test/ci-docs-only.test.ts` 锁定（`ci.yml` 与 `binaries.yml` 的文档路径列表必须一致）。
