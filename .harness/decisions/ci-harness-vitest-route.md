---
id: ci-harness-vitest-route
date: 2026-12-25
change: harness-foundation
status: accepted
title: harness CI 走 CI-2：smoke/installer 一致性进 vitest（pnpm test），不改 workflow
keywords: [ci, vitest, pnpm-test, smoke, installer]
---
harness 的 CI 路线选 CI-2：lib 冒烟与 installer 一致性检查写成 vitest（`test/extensions/harness-*.test.ts`），进 `pnpm test`；不新增 workflow 步骤。

理由：CI-2 是 CI-1 的超集且不动 workflow——smoke 与 CLI 端到端都被覆盖，和 tdd-e2e / experience-loop 的测试同层，`VITEST_MAX_WORKERS` 的并发控制自动生效；CI-1 只把 smoke 接进 lint job，只覆盖 lib 还多改一个 workflow。

后果：
- `ci.yml` 零改动（vitest 已自动被 CI 的 `Test` job 覆盖）；smoke 在 vitest 的 fork 池里跑（临时目录 + `git init`），沿用 tdd-e2e 的先例。
- 行为契约的数量下限用「smoke ≥ 44 项」等断言锁住；CI-1 方案被否决，见 rejected-ci-smoke-in-lint-job。
