---
id: doctor-git-check-ignore
date: 2026-12-25
change: harness-foundation
status: accepted
title: doctor 增加 git check-ignore 双向检查（实施随 CI 后续 PR）
keywords: [doctor, git, check-ignore, gitignore, ci]
---
`doctor` 增加一条检查：用 `git check-ignore` 双向确认——「该跟踪的没被 ignore、不该跟踪的被 ignore」。

理由：现状只查后者，且是字符串匹配 `.gitignore` 而非 `git check-ignore`，用户用全局 gitignore 或 `.git/info/exclude` 排除时查不出来；前者（稳定资产被误 ignore）则完全没查。

后果：
- 检查集合与门禁语义的变化，属 CI/门禁层；实施放 CI 后续 PR（与 5-1 / 5-2 一起），本决议只备案。
- 检查以「路径清单」为事实源：跟踪侧 = `decisions/`、`tasks/`、`proposals/`、安装脚本与 skills、`opencode.json`；忽略侧 = `progress.json`、`progress.md`、`runs/`、`.lock/`。
