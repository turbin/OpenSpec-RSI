---
id: project-level-superpowers-pin
date: 2026-12-24
change: harness-foundation
status: accepted
title: superpowers 项目级安装并在 opencode.json 里锁定版本
keywords: [superpowers, opencode-json, plugin, version-pin, install]
---
superpowers 必须安装且必须集成，没有降级回退；安装方式是项目级 `opencode.json` 的 `plugins` 数组，带版本锁定；不做全局安装。

理由：全局安装意味着「在我机器上能用」，别人、别的 worktree、CI 都不一定；版本不锁意味着今天能加载的 plugin 明天可能加载失败。降级回退会让人以为质量循环在跑，其实没有。

后果：
- installer 把 `superpowers@git+https://github.com/obra/superpowers.git#vX.Y.Z` 写进 `opencode.json`，并把 `opencode.json` 从 `.gitignore` 移出（它必须入 git）。
- `harness.mjs doctor` 检查 plugins 里有版本锁定的 superpowers；`harness-apply` 的前置条件是 doctor 全绿。
- installer 发现 `opencode.json` 仍被 ignore 或不是合法 JSON 时拒绝继续，不覆盖。
