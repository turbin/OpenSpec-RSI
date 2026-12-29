---
id: ci-docs-md-pure-exclusion
date: 2026-12-28
change: harness-foundation
status: accepted
title: 5-2 的机制形态是纯排除清单：从文档排除里拿出 .harness/** 与 .agents/**
keywords: [ci, docs-only, exclusion, last-match-wins, workflow]
supersedes: ci-docs-md-trigger-tests
---
5-2 的机制形态修正为纯排除清单：在 CI `code` 过滤器的文档排除（last-match-wins）里拿出 `.harness/**`、`.agents/**`，让这两个目录里的 `.md` 计入 code。

修正内容：
- 纯排除清单是最终形态：只调整文档排除集合本身，不新增正向条目；嵌套的 `.md` 本来就计入 code，无需正向条目。
- 正向条目版被否决（失败史）：把 `.harness/**`、`.agents/**` 做成正向条目后，与 `code` 的 AND 合取令 `code` 恒 false，全部测试被跳过。见 rejected-ci-docs-md-positive-entries。
- 确切形态由 `test/ci-docs-only.test.ts` 锁定：`ci.yml` 与 `binaries.yml` 的文档路径列表必须一致，改一处就要改两处。
- CI 路线不变，仍是 CI-2（vitest 进 `pnpm test`，见 ci-harness-vitest-route）；实施随 CI 后续 PR。

后果：
- ci-docs-md-trigger-tests 的原文保留不改（可追溯），由本决议 supersedes。
- 5-2 的裁决本身（`.harness/**`、`.agents/**` 的 `.md` 触发测试）不变，只是机制形态从「正向条目」修正为「纯排除清单」。
