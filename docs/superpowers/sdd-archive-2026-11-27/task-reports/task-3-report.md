# Task 3 Report: 配置发现与 `e2e-gate.mjs` 运行协议

**Status: DONE** — 28/28 PASS，已提交 `9c02153 feat(ext): e2e-gate run protocol with fail-closed command discovery`。

## What I implemented

- **`extensions/tdd-e2e/scripts/lib/config.mjs`**（新建，零依赖 ESM）
  - 导出与 brief Interfaces 逐字一致：
    - `loadProjectConfig(projectRoot)` → `{ command, enforce, allowlist, include, collect, produces, skipApproved }`（缺省全 null/false；读 `tdd-e2e.config.json`；坏 JSON / 字段类型不符 → 抛 `code:'invalid-config'` fail-closed；未知键忽略）
    - `discoverCommand({ projectRoot, changeMetadata })` → `{ command, source: 'config'|'package-json'|'change-metadata'|null }`（受信源优先：config command → package.json `scripts["test:e2e"]` → change 级 `x-tdd-e2e.command` 提示；空白 command 视为未配置防 shell 空串装绿；package.json 坏 JSON 仅在 config 无 command 时才读、读则 fail-closed；changeMetadata 兼容 values 记录与 `{values, typos}` 外壳）
    - `parseChangeMetadata(changeDir)` → `{ values, typos }`（零依赖最小子集：顶层 `key: value` 标量、true/false → boolean、引号剥离、行尾注释按 YAML plain scalar 语义去除、嵌套行/文档头跳过；文件缺失 → 空值不抛）
  - typo 诊断（设计 §6.3 近似键）：`x-tdd-e2e_skip`、裸 `skip_reason`/`command`/`skip`、命名空间变体（`x-tdd-e2e.comand`、`x-tdd-e2e.whatever`）→ 入 `typos`；核心键（`schema`、`skip_specs`、精确三键）不误报。
- **`extensions/tdd-e2e/scripts/e2e-gate.mjs`**（新建，CLI 可直接 node 执行）
  - 运行协议（设计 §6.3，按 brief 顺序）：发现命令（全空且无豁免 → `no-command` exit 1）→ 前指纹 `computeInputKeyV1` → `spawn(shell, detached 进程组)`（超时 kill 进程组 → **124 红**）→ 后指纹（不一致 → `stale-inputs` 作废 exit 1）→ 写 `openspec/changes/<name>/evidence/.staging/<run-id>/e2e-result.json`（字段：runId、exitCode、summary、inputKeyBefore/After、authority、commandSource、timestamp、timeoutMs + 裁定 2 的 `policyVersion`）→ 绿则按 `collect` 生成制品清单（文件名+sha256+大小，glob 支持 `**`/`*`/`?`）→ `--json` 输出。
  - 判定优先级（authority 不参与）：timeout(124) > stale-inputs(1) > 测试退出码(原样) > missing-produces(1) > pass(0)。
  - **authority 仅记录**（裁定 3）：显式 `--authority` > `env.CI` 为真 → `'ci'` > `'local'`；只进 record 字段。
  - **`policyVersion`**（裁定 2）：按命中源读 `tdd-e2e.config.json`/`package.json` 内容 sha256；change-metadata 源或读不到 → null。
  - 豁免（命令链全空时）：`config.skipApproved` 或 change 级 `x-tdd-e2e.skip: true` + 非空 `x-tdd-e2e.skip_reason` → `status:'skipped'` exit 0（skipSource 分别为 config/change-metadata）；skip 无 reason 仍 fail-closed。
  - 错误路径：`invalid-config` / `invalid-package-json` / `change-not-found` / `no-command` / `fingerprint-failed` / `stale-inputs` / `missing-produces` / `staging-failed`（均 exit 1 + JSON error）；`invalid-args`（缺 --change、坏 --authority、未知参数）exit 2；子进程 stdout/stderr 转发到 gate stderr 保证 `--json` stdout 可解析。
  - **`--finalize` 占位**（裁定 1）：输出 `{"error":"not-implemented"}`、exit 2，未提前实现。
  - `--rerun` 与默认同协议（解析后无分支差异）。
- **`test/extensions/tdd-e2e-gate.test.ts`**（新建，28 用例）：brief 节选 5 用例逐字落地 + 按同风格补齐全集（命令优先级三级 source 断言并用 marker 文件证明实际执行源、produces 缺失、前后指纹不一致作废、staging 字段齐全、staging 写失败、change-not-found、非 git 指纹失败、坏 package.json、空白 command 不装绿、豁免两分支、--rerun、非法 authority、人类可读输出、config.mjs 三函数单元面）。

## Test results

- `corepack pnpm exec vitest run test/extensions/tdd-e2e-gate.test.ts` → **28 passed (28)**
- `corepack pnpm exec vitest run test/extensions/` → **6 files / 69 passed**（含 Task 1/2 邻域回归）
- 输出干净：无杂音、无 stray 进程（超时用例后 `pgrep node -e` 为空）。

## TDD Evidence

**RED**（Step 2 — 实现文件移出后跑测试，模块不存在即失败）：
```
$ mv extensions/tdd-e2e/scripts/{lib/config.mjs,e2e-gate.mjs} /tmp/... && corepack pnpm exec vitest run test/extensions/tdd-e2e-gate.test.ts
 FAIL  test/extensions/tdd-e2e-gate.test.ts
Error: Cannot find module '../../extensions/tdd-e2e/scripts/lib/config.mjs'
 Test Files  1 failed (1) / Tests  no tests
```
恢复实现后再跑 → 24/24 PASS（当时版本）。

**GREEN**（Step 4，当前提交版本）：
```
$ corepack pnpm exec vitest run test/extensions/tdd-e2e-gate.test.ts
 Test Files  1 passed (1)
      Tests  28 passed (28)
```

**断言级 RED 补证（突变测试，证明测试抓行为而非仅抓导入）**：把 `no-command` 分支 exit 1 突变为 0 →
```
× fail-closed: 命令链全空且无豁免 → exit 1 且 JSON 报 no-command   AssertionError: expected +0 to be 1
× 豁免：change 级 x-tdd-e2e.skip 需 reason；…仍 fail-closed no-command
× 空白 config command 视为未配置（不装绿）…
 Tests  3 failed | 25 passed (28)
```
`git checkout` 还原 → 28/28 PASS（工作区干净，突变未入提交）。

## Files changed

- `extensions/tdd-e2e/scripts/lib/config.mjs`（新建）
- `extensions/tdd-e2e/scripts/e2e-gate.mjs`（新建）
- `test/extensions/tdd-e2e-gate.test.ts`（新建）
- 提交：`9c02153 feat(ext): e2e-gate run protocol with fail-closed command discovery`（3 files, +1096）

## 裁定落地核对

1. **--finalize 占位** ✓ 仅输出 `{"error":"not-implemented"}` exit 2（手动冒烟验证），完整实现留给 Task 4。
2. **policyVersion** ✓ staging JSON 与 stdout 均含该字段；按命中源 hash 策略文件，change-metadata → null（测试断言三源各自取值）。
3. **authority 优先级** ✓ 显式 > env.CI 真 > local；仅记录——测试断言同项目改 authority 两次运行 exit code 相同、仅字段不同。
4. **runGate 补齐** ✓ spawn node + 收集 stdout/exit code，缺省补 `--json`、强制 `CI:''` 保证默认 authority 可测；brief 全集（优先级三级、produces 缺失、指纹不一致作废等）按同风格补全。
5. **命令发现链只读项目级受信源** ✓ 三级链 + 全空无豁免 → exit 1 `error:'no-command'`（brief 逐字用例）。

## Self-review findings（已修复）

- **发现并修复**：`parseArgs` 的 `need` 闭包最初引用循环外声明的 `i`（作用域 bug）→ 改为循环内定义。
- **发现并修复**：空白 config command（`'   '`）会被 shell 执行成 exit 0 无测试装绿 → `discoverCommand` 对 config 级也做 trim 非空校验，并加回归测试。
- **发现并修复**：`discoverCommand` 容错解包 `{values, typos}` 的判定过宽（values 记录恰好含 `values` 键即误判）→ 改为同时要求 `typos` 为数组。
- **发现并加固**：YAML 值的行尾注释（`skip: true # note`）原实现会留下 `# note` 破坏 boolean 判定 → 按 plain scalar 语义去注释；引号包裹值带注释也能正确取引号内原文。
- **发现并加固**：孙进程持有 stdio 管道时 `close` 不触发会挂死 gate → `exit` 后 2s 兜底销毁流。
- **补测试**：坏 package.json（fail-closed 与"config 有 command 则不读"双分支）、非 git 项目 `fingerprint-failed`、非法 `--authority`、空白 command。

## Concerns（交控制器）

1. **豁免语义超出 brief 显式范围**：brief 只写"全空且无豁免 → fail-closed"，未定义豁免构成。我按设计 §6.3/Q2（`x-tdd-e2e.skip` + `skip_reason`）与 config 字段 `skipApproved` 实现了两分支豁免（exit 0 + `status:'skipped'`）。若控制器本意是"gate 不做豁免、豁免只归 lint"，需要裁定回退——当前行为是 fail-closed 的补充而非放松（无豁免仍 exit 1）。
2. **`--timeout` 是 brief CLI 签名行未列但测试用到的参数**（`gate --timeout 1000`），已实现；默认 600000ms。
3. **`skip` 仅在命令链全空时生效**：config 有 command 时即使 change 声明 skip 也照跑（发现链优先）。设计未明说此交互，选择了"有命令就跑"的保守方向。
4. staging 路径按 change 相对路径 `openspec/changes/<name>/evidence/.staging/<runId>/`（与 fingerprint 的 EXCLUDED_GENERATED 对齐，写证据不弄脏指纹）——Task 4 的 `stageDir(projectRoot, runId)` 签名若取 projectRoot 顶层 `evidence/`，需 Task 4 接线时对齐。
