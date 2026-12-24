---
id: host-agnostic-protocol
date: 2026-12-24
change: harness-foundation
status: accepted
title: 协议与宿主无关，宿主能力在运行时探测
keywords: [protocol, capability-detection, host, opencode]
---
harness 的协议（账本、简报、恢复、状态机）不绑定任何 agent 宿主；需要宿主能力的地方（派发子 agent、模型选择）在运行时探测。

理由：宿主（OpenCode / Claude Code / 其他）的子 agent 接口和模型命名各不相同，且在变。把宿主细节写进协议，换宿主就得改协议。

后果：
- `harness.mjs` 零运行时依赖，只用 git、Node、openspec CLI。
- 宿主相关的只有 skill 文本里的派发指引；换宿主时改 skill，不改脚本。
- `config.json` 里的 `agents.roles.*.model` 是可选覆盖，不是协议的一部分。
