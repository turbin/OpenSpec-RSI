---
id: rejected-ci-smoke-in-lint-job
date: 2026-12-25
change: harness-foundation
status: rejected
title: 否决：CI-1——把 smoke 接进现有 Lint & Type Check job
keywords: [ci, smoke, lint-job, workflow, vitest]
---
把 `extensions/harness/scripts/lib/smoke.mjs` 作为一步加进 `ci.yml` 的 Lint & Type Check job（CI-1 路线）。

否决理由：
- 只覆盖 lib 冒烟，不覆盖 CLI 端到端与 installer 一致性——而后者同样需要 CI。
- lint job 的条件也是 `code == 'true'`，所以它同样解决不了「只改 .md 不触发测试」的缺口。
- CI-2（vitest 进 `pnpm test`）是 CI-1 的超集且不动 workflow；为更弱的方案改 workflow 不划算。
- 采纳的替代方案见 ci-harness-vitest-route。
