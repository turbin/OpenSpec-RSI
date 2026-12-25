---
id: archive-gate-deferred
date: 2026-12-25
change: harness-foundation
status: accepted
title: 归档门禁（CI-4）推迟：等 harness 跑过 2–3 个真实 change 后以 opt-in 再议
keywords: [ci, archive-gate, tdd-e2e, opt-in, ledger]
---
tdd-e2e 归档门禁暂不接 harness：等 harness 跑过 2–3 个真实 change、状态机稳定后再议，届时以 opt-in 形式提供。

理由：harness 目前不是所有 change 的必经流程（只有走 `/harness-apply` 的 change 才有账本），现在把「账本全 done」设为归档门禁等于强制所有 tdd-driven change 走 harness——在没有真实使用数据前，这是把实验性流程变成全仓硬约束。

后果：
- 触发条件：2–3 个真实 change 跑完后重开讨论。
- 届时的形态：opt-in（例如 `config.json` 的 `orchestration.requireLedgerOnArchive`），默认不开。
