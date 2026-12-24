---
id: todo-002
title: 试跑 tdd-e2e 并评估 agent 修复 loop
status: done
summary: v1 落地后验证门禁，记录真实 change 是否需要人工唤起 agent 继续修复
---

前置：`tdd-e2e` v1 落地，受管归档和 CI required check 已接线。

按[设计文档 §7.1](../docs/superpowers/specs/2026-11-26-tdd-e2e-artifacts-design.md#71-修复-loop-试点)执行：

- [x] 用可复现回归验证红灯拦截，修复后确认新候选通过验收。
- [x] 用真实 change 试跑，记录 run ID、失败摘要和是否需要人工重新唤起。
- [x] 记录试点结论。达到设计中的两个独立 change 阈值时，重开本地修复 loop 设计议题。

## 试点记录（2026-12-22）

执行环境：dogfood 仓（本仓），分支 `chore-deps-bump-the-website-dependencies-group-a/archive-completed-changes`
（基于 `origin/main` = `40600b7`，含 3 个归档提交），gate 入口 `node openspec/tdd-e2e/e2e-lint.mjs --gate --json`，
命令发现 `package.json scripts["test:e2e"]` = `vitest run test/cli-e2e`，策略源 `ref:origin/main`。

### 1. 红灯拦截（可复现回归）

| 步骤 | 操作 | aggregate | projectRun | exit |
|---|---|---|---|---|
| 基线 | 无改动 | PASS | rerun passed (exit 0) — 19 files / 149 tests | 0 |
| 注入 | 在 `test/cli-e2e/apply-wrapped-tasks.test.ts` 追加一条 `expect(1+1).toBe(3)` | **FAIL** | test-failed: rerun exited 1 | **1** |
| 修复 | 还原测试文件 | PASS | rerun passed (exit 0) | 0 |

结论：gate 判定只认进程内真实重跑的退出码；注入回归未提交、未勾任何 checkbox，仍被拦截。
change 级判定正确：3 个归档 = `NOT_APPLICABLE`（effective schema `spec-driven`，enforce `none`），
3 个删除 = `deleted-clean`。附带 1 条 `diff-outside-inputs` 警告（51 个归档路径不在指纹输入集），属预期。

### 2. 真实 change 观察（run ID / 失败摘要 / 是否需人工唤起）

- **run ID**：本次未产生 run bundle。`--gate` 项目级重跑不发布 `evidence/runs/<runId>/`，
  run bundle 仅由 change 级 `e2e-gate.mjs --change <name> --finalize` 生成；本仓当前无 `tdd-driven`
  schema 的活跃 change（唯一活跃 change `add-tool-command-surface-capabilities` 为 `spec-driven`）。
  证据即上表三次 gate 调用的 JSON 输出（`policyVersion f2ee51c5…`，`base 40600b7`）。
- **失败摘要**：`test-failed: rerun exited 1`，vitest 报 `1 failed`（注入用例）。
- **agent 是否自行修复**：**是，无需人工重新唤起**。agent（本次会话）在同一轮内：
  读到 gate JSON → 定位到自注入的用例 → 还原文件 → 重跑 gate 确认 PASS。
  gate 的 `--json` 输出含 `error`/`exitCode`/`command`，足够 agent 直接行动，未出现"可修复但停下等待"。

### 3. 试点结论

**未达阈值，保留"待评估"，不重开本地修复 loop 议题。**

对照 §7.1 第 3 项判据：需要**两个独立 change**都出现「问题可复现且可在现有授权范围内修复，
但 agent 停下等待人工唤起」。本次观察：

- 独立 change 数 = **0**（项目级 gate 试跑，非 change 级 `--finalize` 路径）
- 出现「可修复却停下等待」次数 = **0**
- 按 §7.1 末句："没有观察到可修复的红灯时，证据不足，保留待评估结论。"

**残余与建议**：

- 本次只覆盖了项目级 `--gate` 路径；change 级 `--finalize` → run bundle → 受管归档 `--archive-gate --execute`
  路径尚未在真实 `tdd-driven` change 上试跑。下一个采用 `tdd-driven` schema 的 change 落地时应补一次
  端到端观察，届时再评估是否重开议题。
- 自注入回归的"修复"是 agent 自己造成的，修复动机比真实回归弱；真实 e2e 红灯下 agent 是否同样
  一轮内修复，仍需后续真实样本。
