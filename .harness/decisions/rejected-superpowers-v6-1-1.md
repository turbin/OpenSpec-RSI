---
id: rejected-superpowers-v6-1-1
date: 2026-12-24
change: harness-foundation
status: rejected
title: 否决：按指示锁定 superpowers v6.1.1
keywords: [superpowers, version-pin, v6.1.1, v7.1.0, load-error]
---
按原始指示把 superpowers 锁在 `#v6.1.1`。

否决理由：v6.1.1 在 OpenCode v2.5.1 上加载失败（`PluginModule.LoadError: Missing key ["default"]`），一个 skill 都加载不出来——与 D8「必须安装且集成」直接冲突。v7.1.0 在同一环境下 13 个核心 skill 全部可调用。

后果与状态：
- 当前锁定 `#v7.1.0`。
- 这是与指示的偏差，**待 owner 追认**；若 owner 坚持 v6.1.1，需要先解决 OpenCode 侧的加载问题，harness 侧只需改 installer 的默认版本号。
