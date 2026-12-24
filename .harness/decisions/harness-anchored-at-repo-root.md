---
id: harness-anchored-at-repo-root
date: 2026-12-24
change: harness-foundation
status: accepted
title: .harness/ 锚定代码仓根，不跟 OpenSpec store 走
keywords: [anchor, repo-root, worktree, store, openspec-root]
---
`.harness/` 永远在代码工程仓根（`git rev-parse --show-toplevel`，在 worktree 里就是该 worktree 的根）。定位 `openspec/` 用 CLI 返回的 `root.path` / `planningHome`，定位 `.harness/` 一律用代码仓根或显式 `--project`。

理由：账本是关于这份代码的（分支、commit、工作树）。OpenSpec store 可以在别处甚至被多个仓共享，把账本放到 store 里会让两个仓的进度互相覆盖。

后果：
- 在 worktree 里跑，账本就属于那个 worktree。
- 已知限制：`--project` 只重新锚定 `.harness/`；CLI 暂不支持独立的 OpenSpec store（`--store`）。
