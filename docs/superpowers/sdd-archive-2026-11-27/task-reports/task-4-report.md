# Task 4 Report — `--finalize` 幂等收尾与 bundle 发布

**Status:** DONE（含 pre-review fix round：组合键扩至规划面，裁定①②已落地）
**Commit:** `a2cd9ea` feat(ext): finalize idempotency with bundle reuse conditions + `17c6f03` fix(ext): 组合键覆盖 change 规划面
**Branch:** feat/tdd-e2e-extension（worktree adc547）

## What I implemented

### 1. 新建 `extensions/tdd-e2e/scripts/lib/bundle.mjs`（182 行，零依赖 ESM）

Interfaces（裁定后签名，Task 5/6 依赖面）：

| 导出 | 语义 |
|---|---|
| `createRunId()` | UTC 时间戳（`[:.]`→`-`）+ `randomBytes(3)` hex |
| `stageDir(changeDir, runId)` | `<changeDir>/evidence/.staging/<runId>/`（change 相对，对齐 Task 3 已实现路径） |
| `computeContentHash(fingerprintHash, metadataHash)` | 内容 hash = 前后指纹 ⊕ change 元数据（`.openspec.yaml`，EOL 归一化，缺失→空串） |
| `combineInputKey(contentHash, policyVersion)` | **组合键 = sha256(内容 hash + policyVersion)**（裁定 2 公式逐字，`\0` 分隔防拼接歧义） |
| `verifyBundle(bundleDir, inputKeyHash)` | → `{ complete, success, manifestOk, reusable }` |
| `publishBundle({ stagingDir, bundleDir })` | 同文件系统原子 `rename`；EXDEV 回退 `cpSync`+`rmSync`（copy+unlink）；失败清理半成品 bundle（staging 残留由下次 finalize 的 stale-staging 清理接管） |
| `acquireRunLock(changeDir)` / `releaseRunLock(changeDir)` | `<changeDir>/evidence/.run-lock`，`openSync('wx')` **EEXIST 即忙 → 抛 `code='run-locked'`**；setup 失败 → `staging-failed` |

**复用条件（brief 逐字落地）**：`reusable = 完整（e2e-result.json + evidence.md 关键文件齐且记录可解析）∧ 成功（exit 0）∧ 通过清单校验（manifestOk：无 collect→真空过；有→file/sha256-64hex/size≥0 形态齐）∧ 同组合键（记录 `contentHash`+`policyVersion` 重算 == 给定键）`。红灯/损坏/键变 → `reusable=false`。

### 2. 修改 `extensions/tdd-e2e/scripts/e2e-gate.mjs`（接入 `--finalize`，替换占位）

- `runGate` 拆为 **runGate（①配置②change存在性 + finalize 锁包装）+ runProtocol（③→⑪运行协议）**；非 finalize 路径行为不变（Task 3 的 28 测试全绿）。
- **finalize 全程持锁**：②后 `acquireRunLock`（忙 → `run-locked` exit 1，且**不释放他人锁**）→ `cleanStaleStaging`（清理发布前中断残留）→ `runProtocol` → `finally releaseRunLock`。
- **复用判定在⑥前指纹之后、⑦ spawn 之前**：组合键 = `combineInputKey(computeContentHash(before.hash, metadataHash), policyVersion)`；扫 `evidence/runs/`（run-id 时间戳倒序最新优先）→ `verifyBundle().reusable` → **直接返回既有 runId（`reused:true`，不重跑不重发，exit 0）**，并幂等重写顶层 `evidence.md` 投影（内容全由存储记录导出 → 字节稳定）。
- **新 run 路径**：运行协议 → staging（`stageDir`）→ 记录附加 `contentHash/inputKeyHash/command`、绿时 `artifacts` 入记录（清单进 bundle）→ 写 bundle 内 `evidence.md` → `publishBundle` 原子发布到 `evidence/runs/<runId>/` → 顶层 `evidence.md` 投影 → 输出附 `reused:false/state/bundle/evidenceMd`。
- **两态**：`bundleState()` 用 `git ls-tree --name-only HEAD -- <bundle rel>` 判 E3——入 HEAD → `committed-pending-ci`（已提交待 CI 验收），否则 → `local-finalized`（本地收尾完成）。
- **`evidence.md` 人读投影**：五节模板节名逐字对齐 `extensions/tdd-e2e/schema/templates/evidence.md`（`## 台账回填`/`## e2e 摘要`/`## 失败清单`/`## 制品清单`/`## 豁免标记`），引用 runId、命令/退出码/组合键/authority（标注"仅记录"）/制品/豁免；注释明示非权威。
- `main` 删除 `not-implemented` 占位；`--finalize` 需过 `--change` 校验（缺 → `invalid-args` exit 2）。`createRunId` 从 bundle.mjs 导入（本地 `makeRunId` 删除）。`KNOWN_ERROR_CODES` 增 `run-locked`/`publish-failed`。

### 3. 测试追加 `test/extensions/tdd-e2e-gate.test.ts`（+10 用例，38 总）

brief 7 用例全集补齐 + 自查清单项（两态/run lock/usage）：

1. 同键重复 finalize 复用既有 bundle（断言同 runId、`reused`、bundle 关键文件、记录存 contentHash/policyVersion、投影五节+runId、**锁已释放**、**命令副作用计数=1 证明不重跑**）
2. 输入变化后重跑 → 新 run（runId/inputKeyHash 均变）
3. 同键损坏 bundle（删 e2e-result.json）→ `verifyBundle` 全 false → 重建新 run
4. 红灯 bundle：`verifyBundle = {complete:true, success:false, manifestOk:true, reusable:false}` → 不复用重建（exit 1 保持）
5. 发布前中断：预置脏 staging → 被清理、`.staging` 空、bundle 落地、再次 finalize 幂等成功
6. 仅元数据变化 → 新 run（断言 `inputKeyBefore` 不变 + `contentHash`/`inputKeyHash` 变——元数据经组合层入键）
7. 移动 bundle 任一文件 → 旧 bundle `reusable:false`（旧检查不可放行）+ **键不变**（键含 bundle 路径外输入）→ 重建
8. 两态：未提交 `local-finalized` → `git add -A && commit` → 同 runId 复用且 `committed-pending-ci`
9. run lock 被持有 → `run-locked` exit 1、不碰他人锁、释放后可收尾
10. 缺 `--change` 的 `--finalize` → `invalid-args` exit 2

## Test results

- `corepack pnpm exec vitest run test/extensions/tdd-e2e-gate.test.ts` → **38/38 PASS**（提交前后各一次，输出干净无杂音）
- 邻域 `corepack pnpm exec vitest run test/extensions/` → **6 文件 79/79 PASS**（无回归）
- 人工冒烟：非 `--json` 模式两次 finalize 同 runId（`PASS exit=0 run=…`），evidence.md 五节渲染正确

## TDD Evidence

**RED**（Step 2，实现前）：
```
$ corepack pnpm exec vitest run test/extensions/tdd-e2e-gate.test.ts
 FAIL  test/extensions/tdd-e2e-gate.test.ts
Error: Cannot find module '../../extensions/tdd-e2e/scripts/lib/bundle.mjs'
     imported from .../test/extensions/tdd-e2e-gate.test.ts:13:1
 Test Files  1 failed (1)
      Tests  no tests
```
预期原因：`bundle.mjs` 是本任务待创建文件（尚不存在），且 `--finalize` 仍是 Task 3 的 `not-implemented`/exit 2 占位——新用例必然失败。

**GREEN**（Step 4，实现后）：
```
$ corepack pnpm exec vitest run test/extensions/tdd-e2e-gate.test.ts
 Test Files  1 passed (1)
      Tests  38 passed (38)
   Duration  8.34s
```
（28 既有 + 10 新增；verbose 输出逐条 ✓，无 stderr 杂音）

**变异抽查**（证明新测试非空转，随后已还原并复跑 GREEN）：
- 变异 A：`computeContentHash` 丢弃 metadataHash → `仅元数据变化` 用例 **FAIL** ✓
- 变异 B：`verifyBundle` 恒 `reusable=false` → `同键重复 finalize 复用` 用例 **FAIL** ✓

## Files changed

- **create** `extensions/tdd-e2e/scripts/lib/bundle.mjs`
- **modify** `extensions/tdd-e2e/scripts/e2e-gate.mjs`
- **modify** `test/extensions/tdd-e2e-gate.test.ts`
- 零新依赖（仅 node 内置：crypto/fs/path/child_process）；未动 lint、未动 schema、未动其它测试文件

## Self-review findings

- **完整性**：幂等 4 用例 + 恢复 3 用例（brief 7 全集）+ 两态语义 + run lock + 原子 rename 发布 + evidence.md 五节投影——全部落实并有断言。
- **失败路径半态**：publish 失败移除半成品 bundle；脏 staging 下次 finalize 起手清理；锁 `finally` 释放（含 pre-flight/豁免/错误早退路径）；顶层投影写失败 → 下次 finalize 复用时自愈重写。
- **并发互斥**：`openSync('wx')` 单写者锁全程持锁；拿不到锁 fail-closed 且不释放他人锁（测试断言锁内容未动）。
- **纪律**：只建 brief 列出的 3 个文件；YAGNI（未加 `--rerun`×`--finalize` 组合语义、未做锁 PID 活性检测、未做 delta/台账入键——均无需求）。
- **TDD**：RED + GREEN + 两次变异抽查证据齐全；提交前该文件全量跑过。
- 实现中自查发现并修复一处作用域 bug（`cfg` 从 `runGate` 泄漏进 `runProtocol` → 显式传参）。

## Concerns（供控制器裁定）

1. **`contentHash` 语义与裁定 2 字面的取舍（最重要）**：裁定 2 写 `contentHash（前后指纹）`，但 brief 测试 6 要求"键含元数据"，而 Task 2 指纹对 `openspec/changes/` 全排除（`.openspec.yaml` 不可能进指纹）——三者数学上不可同时字面成立。落地取舍：**`contentHash = sha256(前后指纹 ⊕ .openspec.yaml hash)`（设计 §6.3"内容输入含规划元数据"的组合点）**，`组合键 = sha256(contentHash + policyVersion)` 公式逐字，原始前后指纹仍存 `inputKeyBefore/inputKeyAfter`。若控制器要求 `contentHash` 字面 = 裸指纹，需改为三元组合键或给 `metadataHash` 单列字段——只影响字段命名，测试 6 语义不变。

## Fix round（pre-review 裁定①②：组合键扩至规划面）— commit `17c6f03`

**裁定（设计 §6.3"本地硬路径冻结"逐字）**："运行输入、台账、`.openspec.yaml` 元数据、策略标识一并进 run bundle 输入键"——关切①（仅 `.openspec.yaml` 不够）成立：台账（`tests/`）与 delta（`specs/`）必须入键，否则改台账/delta 后复用旧 bundle = 陈旧证据（E2 快照复验会漏）。

### 键结构（选定方案：`contentHash` 改为含规划面的内容段 + 新增 `planningHash` 三段可审计）

```
planningHash = tree-hash( <changeDir>/{specs/**, tests/**, .openspec.yaml} )   // 新增
contentHash  = sha256( fingerprintHash ⊕ planningHash )                        // 内容段（改语义）
inputKeyHash = sha256( contentHash ⊕ policyVersion )                           // 组合键（公式不变）
```

- **`computePlanningHash(changeDir)`**（`bundle.mjs` 新导出）：递归 walk `specs/`、`tests/` + 根级 `.openspec.yaml`，**EOL 归一化 import 自 Task 2 的 `normalizeEol`（口径与指纹一致）**，逐文件 sha256 后按相对路径码元序聚合（与 `computeInputKeyV1` 同一 tree-hash 形制）；目录/元数据缺席 → 不入列（稳定）；**symlink → fail-closed 抛 `fingerprint-failed`**（含 planning 根自身）。
- **`computeContentHash(fingerprintHash, planningHash)`**：签名第二参由 `metadataHash` 改 `planningHash`（语义扩展，公式不变），调用点唯一（gate finalize 分支）。
- **`verifyBundle` 比对键不变** = `sha256(record.contentHash ⊕ record.policyVersion)`，因 `contentHash` 已含规划面 → 比对键自动 = 完整组合键（内容段 + policyVersion），满足裁定要求 2。
- **记录三段入键可审计**：bundle `e2e-result.json` 存 `inputKeyBefore`（指纹段）、`planningHash`（规划面段，新字段）、`policyVersion`（策略段）+ 派生 `contentHash`/`inputKeyHash`；`inputKeyBefore/After` 保留不动；evidence.md 投影的输入键行改为展示三段。
- gate：`computeMetadataHash` 删除（被 `computePlanningHash` 取代），规划面 hash 计算包 try → `fingerprint-failed` fail-closed；复用路径 `out` 也带 `planningHash`。

### 新增测试（+2，参数化）

- `it.each` **规划面变化（`tests/ 台账` | `specs/ delta` 任一行）→ 指纹不变但组合键变 → 不复用旧 bundle，新 run**：绿 bundle 落地后改目标文件任一行 → 再 finalize → 断言新 `runId`、`reused:false`、`inputKeyBefore` 不变（裸指纹排除 `openspec/changes/`）、`planningHash`/`contentHash`/`inputKeyHash` 均变。
- 既有"同键重复 finalize"用例补**三段公式审计断言**：`contentHash === sha256(inputKeyBefore ⊕ planningHash)`、`inputKeyHash === sha256(contentHash ⊕ policyVersion)`（直接锁死裁定公式）。
- 既有"仅元数据变化"用例补 `planningHash` 变断言（`.openspec.yaml` 属规划面）。

### 验证

- `corepack pnpm exec vitest run test/extensions/tdd-e2e-gate.test.ts` → **40/40 PASS**（38 + 2 新增）
- 邻域 `corepack pnpm exec vitest run test/extensions/` → **6 文件 81/81 PASS**（无回归）
- **变异抽查**（还原后复跑 GREEN）：`computePlanningHash` 去掉 `specs`/`tests` 两根（退回裁定前语义）→ 新增 2 用例 **FAIL** ✓
2. **delta/台账未入键**：设计 §6.3 内容输入还含"规划根 delta/台账"（tasks.md/specs 等）。brief 只测元数据，按 YAGNI 未纳入；若 Task 5 快照绑定需要，dispatch 时裁定（届时把 change 目录内非生成文件并入 `computeContentHash` 即可，排除清单需补 `evidence.md` 投影本身）。
3. **红灯也发布 bundle**（诊断价值，沿 Task 3"红灯照常写入"口径）：`runs/` 会积累红 bundle，永不被复用但占目录；如需"红灯只留 staging 不发布"改一处即可（测试 4 断言了红 bundle 存在）。
4. **陈旧锁**：进程崩溃残留 `.run-lock` → 后续 finalize 恒 `run-locked`（fail-closed，brief 只要求 EEXIST 即忙）；人工删锁恢复。未做 PID 活性检测（YAGNI）。
5. **`verifyBundle` 清单校验为结构校验**（接口无 `projectRoot`，无法重算制品内容 hash）；制品内容复验属于 Task 5 的权威重跑/判定面。
6. **复用路径会重写顶层 `evidence.md`**（内容字节稳定，仅修复缺失/漂移）——它是设计定性的"非权威投影"，手工编辑会被覆盖。
