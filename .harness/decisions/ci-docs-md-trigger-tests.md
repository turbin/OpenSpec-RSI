---
id: ci-docs-md-trigger-tests
date: 2026-12-25
change: harness-foundation
status: accepted
title: .harness/** 与 .agents/** 的 .md 改动也触发 CI 测试（改被锁白名单）
keywords: [ci, docs-only, whitelist, markdown, harness]
---
CI 的 `code` 过滤把 `.harness/**` 与 `.agents/**` 从文档排除里拿出来：这两个目录的 `.md` 改动也触发 `Test` job。

理由：决策、提案、skill 全是「只有 lint 才抓得到的损坏」（INDEX 与文件不一致、skill frontmatter 损坏），而它们恰是纯 `.md` 改动；只改 `.md` 的 PR 现在完全跳过测试，这类损坏会静默进 main。

后果：
- 白名单被测试锁住（`test/ci-docs-only.test.ts`），且要求与 `binaries.yml` 一致；三处一起改，单独成 PR 单独评审。
- 影响面是「所有 PR 的 CI 触发条件」，不只是 harness——所以单独评审而非混进其它改动。
- 备选方案「不改白名单、靠本地 doctor 提醒」被否决：依赖人记得跑 doctor，等于没有门禁。
