# 终审修复波报告（final fix-wave）— feat/tdd-e2e-extension

- 日期：2026-11-27
- 基线：分支 `feat/tdd-e2e-extension`，HEAD `9146480`
- 范围：终审 1 Critical（C1，裁定方案 a）+ 4 Important（I1-I4），设计权威 `docs/superpowers/specs/2026-11-26-tdd-e2e-artifacts-design.md` §6.3
- 纪律：零新依赖；不改 src/ 核心；TDD（每项先红后绿）；不派子代理；未动 schema instruction 文案；未顺手修 M1-M5 与延后项（T5 双副本 lib/glob.mjs、T8-① 落位产物入库、步骤名 Title-Case 等均留合并后批次）

## 提交清单（6）

| 提交 | 内容 |
|---|---|
| `20ca05b` fix(ext) | F1：受信 ref 策略/命令解析（契约一），config/lint/gate + 测试 |
| `0c83681` fix(ci) | F1：CI gate 步加 `--policy-ref origin/main` |
| `a5ca5d8` fix(ext) | F2：`skip_specs` 入 PROTECTED_META_KEYS（I1） |
| `d2e777a` fix(ext) | F3：trivially-green-command / diff-outside-inputs 告警（I2） |
| `3df548a` fix(ext) | F4：未知 schema 值 fail-closed（I3） |
| `a747be0` fix(ext) | F5：bundle 台账快照 + verifyBundle complete 判定（I4） |

## 逐项修复与 RED/GREEN 证据

### F1（原 C1，裁定方案 a）· 受信 ref 策略/命令解析（契约一）

**改动**：
- `lib/config.mjs`：新增 `readPolicyFile`（policyRef 设置时 `git show <policyRef>:<相对路径>` 读 tdd-e2e.config.json/package.json，spawn git，cwd=projectRoot；ref 内路径缺失 = 合法缺省，其余 git 失败 fail-closed 抛错）；`loadProjectConfig` 与 `discoverCommand` 增加可选 `policyRef` 参数，输出加 `policySource`（`ref:<ref>` / `working-tree`）；`discoverCommand` 输出 `policyVersion` = 命中策略文件内容 sha256（ref 或工作树同一来源）；导出 `computePolicyVersion(projectRoot, source, policyRef)` 供复验路径复算。
- `e2e-lint.mjs`：`--gate`/`--archive-gate` 加 `--policy-ref <ref>`。缺省 = `origin/main`（`rev-parse --verify` 可解析时），不可解析回退 working-tree 并记 warning（`policy-ref: default origin/main not resolvable — …`）；显式 ref 不可解析 = 用法错误 exit 2。命令发现、policyVersion、enforce/allowlist（整份 config）解析全部走该 ref；被测代码/指纹/规划面仍取 working tree（契约一：候选 checkout 只提供被测代码与测试）。`projectRun` 输出带 `policySource`/`policyVersion`；`--archive-gate` 快照复验的策略版本复算同走 ref（`currentPolicyVersion(…, policyRef)`）。
- `e2e-gate.mjs`：加同名 `--policy-ref`；缺省不设 = 本地 advisory 用 working-tree（不自动取 ref），设置则同语义（显式 ref 不可解析 = exit 2 invalid-args）；run 记录带 `policySource`。
- `.github/workflows/ci.yml`：gate 步加 `--policy-ref origin/main`（fetch-depth:0 已具备）。

**RED（TDD 先红）**：新增 6 个用例（config.mjs 单元 ×2、gate 集成 ×2、lint 集成 ×2）先行失败，另有 3 个既有单元用例因返回形状（+policySource/policyVersion）同步更新后先红：

```
test/extensions/tdd-e2e-gate.test.ts (44 tests | 7 failed)
  × loadProjectConfig: 缺省全 null/false（无 tdd-e2e.config.json）
  × loadProjectConfig: 读取全部字段；非法 JSON 抛 invalid-config
  × discoverCommand: config > package-json > change-metadata 三级优先
  × policyRef：loadProjectConfig/discoverCommand 走 git show 受信版本，policyVersion=ref 内容哈希（工作树篡改不生效）
  × policyRef 不可解析 → fail-closed 抛错（不静默降级 working-tree）
  × --policy-ref：命令与策略标识取受信 ref，工作树篡改不生效（契约一）
  × --policy-ref 缺省不设 = working-tree（本地 advisory）；显式 ref 不可解析 → exit 2 invalid-args
test/extensions/tdd-e2e-lint.test.ts (29 tests | 2 failed)
  × 受信策略 ref：默认 origin/main 解析命令与 policyVersion，工作树篡改 test:e2e 不生效
  × 受信策略 ref 不可解析回退：无 origin/main → 回退 working-tree 并记 warning；显式 ref 不可解析 → exit 2
Tests  9 failed | 64 passed (73)
```

**GREEN**：临时双 ref 仓库用例证明——工作树把 `test:e2e` 改成 `true` 后，缺省（origin/main 可解析）discovery 仍解析 origin/main 版本、真跑 ref 版命令（ran.log 副作用）、`policyVersion` = `git show origin/main:package.json` 内容哈希（≠ 工作树哈希）、`policySource='ref:origin/main'`；finalize 同走 `--policy-ref origin/main` 收尾后 `--gate` 全链 PASS；无 origin/main 时回退 working-tree + warning 断言通过；显式不可解析 ref → exit 2。

```
Test Files  9 passed (9)
Tests  129 passed (129)   （test/extensions/ 全绿）
```

### F2（原 I1）· `skip_specs` 入 PROTECTED_META_KEYS

**改动**：`e2e-lint.mjs` `PROTECTED_META_KEYS` 加 `skip_specs`——既有 change 翻转 `skip_specs`（如把零场景 FAIL 洗成 NOT_APPLICABLE）→ 无受信授权记录 = `unauthorized-metadata-edit` FAIL。新建 change 自带 `skip_specs` 仍合法。

**RED**：
```
× 元数据编辑规则：翻转既有 change 的 skip_specs 须授权记录，未授权 = FAIL（skip_specs 入受保护字段）
Expected: "unauthorized-metadata-edit"
Received: "no-evidence: no finalized run bundle"
```

**GREEN**：`test/extensions/tdd-e2e-lint.test.ts` 30 passed。

### F3（原 I2）· 两个告警类检查（非拦截，入顶层 warnings[]）

**改动**（`e2e-lint.mjs`）：
- `trivially-green-command`：发现的命令为平凡绿（分段全为 `true` / `:` / `exit 0` / 纯 `echo …`，支持 `&&`/`;`/换行分段）→ 告警点名命令与来源（R3/R13 最低成本探测）。
- `diff-outside-inputs`：diff 路径落在指纹输入集之外（未跟踪且未声明 `include`、或被规划目录排除）→ 告警点名路径（stale-inputs 观测不到；§9.1 inputs 逃逸面 / "未跟踪输入须显式声明，否则不受测并告警"）。
- 二者只入 `warnings[]`，aggregate/exit 不变。

**RED**：
```
× trivially-green-command 告警：平凡绿命令（true / : / exit 0 / echo）点名，aggregate/exit 不变
AssertionError: command: true: expected '' to contain 'true'
× diff-outside-inputs 告警：diff 路径落在指纹输入集之外（未跟踪未声明/规划面）→ 告警不拦截
AssertionError: expected '' to contain 'untracked-input.log'
```

**GREEN**：5 种平凡绿命令逐一告警且 PASS/exit 0 不变，真实命令（COUNTER_CMD）无告警；未跟踪未声明输入与规划面路径被点名、指纹输入集内跟踪路径（src/a.ts）不点名；`test/extensions/tdd-e2e-lint.test.ts` 32 passed。

### F4（原 I3）· 未知 schema 值 fail-closed

**改动**（`e2e-lint.mjs`）：`discoverableSchemas()` = 项目 `openspec/schemas/` 目录子目录 ∪ 内置 `spec-driven`；元数据 `schema:` 值与显式 `--schema` 覆盖（含有效 schema 解析结果）对照校验，未知值（如 `banana`）→ `invalid-metadata` FAIL（独立错误路径，不得按"执法范围外"脱管）。测试 fixture 以 `openspec/schemas/tdd-driven/schema.yaml` 等价 install 落位（lint/archive 两个 makeProject）。

**RED**：
```
× 未知 schema 值 fail-closed：对照可发现 schema 集合（项目 openspec/schemas/ + 内置 spec-driven）
AssertionError: expected +0 to be 1   （banana 被当"执法范围外"放行 exit 0）
```

**GREEN**：`schema: banana` → FAIL `invalid-metadata: unknown schema "banana"`（证据全绿也拦）；项目注册 `openspec/schemas/custom-flow/` → 合法 NOT_APPLICABLE；`--schema banana` 显式覆盖同罚。lint + archive 42 passed。

### F5（原 I4）· bundle 台账快照

**改动**：
- `lib/bundle.mjs`：`copyLedgerSnapshot(changeDir, stagingDir)` 把 `<changeDir>/tests/**` 拷入 staging 的 `tests/` 子目录（逐字节、symlink fail-closed），并恒写 `tests/.ledger-snapshot.json` 可枚举清单（快照类型/版本/文件列表；空快照时占位保目录在 git 提交/检出后存续）。
- `e2e-gate.mjs`：`--finalize` 发布（⑩′）先落台账快照再原子发布 `evidence/runs/<runId>/`。
- `lib/bundle.mjs` `verifyBundle`：complete 判定纳入台账快照存在性（`tests/` 在场）→ 缺快照的 bundle 不完整、不可复用、不可被 `--gate` 绑定。
- 既有测试的 bundle 均由 finalize 构造（随本修复自动带快照），`verifyBundle` 返回形状未变，既有 `toEqual` 断言逐条核对后仍逐字成立（含红灯 bundle `complete:true`、损坏 bundle `complete:false` 两例）；另以手工摘除快照的残缺 bundle 钉住新判定。

**RED**：
```
× finalize 发布的 bundle 内含台账快照：tests/** 逐字节拷入 + 可枚举清单
Error: ENOENT: …/evidence/runs/<runId>/tests/ledger.md
× 无 tests/ 的 change 同样落台账快照占位（空快照清单，complete 不因缺台账而塌）
Error: ENOENT: …/evidence/runs/<runId>/tests/.ledger-snapshot.json
× verifyBundle：complete 判定纳入台账快照存在性（缺 tests/ 快照 = 不完整不可复用）
AssertionError: expected { complete: true, … } to deeply equal { complete: false, … }
```

**GREEN**：发布后 bundle 内 `tests/ledger.md`、`tests/sub/more.md` 逐字节随行，清单 `files: ['ledger.md','sub/more.md']`；无 tests/ 的 change 落空清单占位且 `verifyBundle` 四要素全真；摘除快照 → `complete:false`。gate 47 passed。

## 硬门槛验证

1. **聚焦测试先红后绿**：见上（F1 9 红→绿、F2 1 红→绿、F3 2 红→绿、F4 1 红→绿、F5 3 红→绿；每项均在实现前运行并留存失败输出）。
2. **`corepack pnpm exec vitest run test/extensions/`**：

```
Test Files  9 passed (9)
Tests  136 passed (136)
```

（基线 123 → 修复后 136：新增 13 个用例，3 个既有单元断言随返回形状同步更新。）

3. **`corepack pnpm exec vitest run`（全量）**：

```
Test Files  260 passed | 1 skipped (261)
Tests  6665 passed | 20 skipped (6685)
Duration  132.06s
```

0 failures（基线 6652 passed → 6665 passed = 基线 + 新增 13 用例，20 skipped 为仓库既有跳过项）。

4. **`corepack pnpm exec tsc --noEmit`**：

```
tsc exit: 0
```

## files changed

```
.github/workflows/ci.yml                   |   5 +-   (F1)
extensions/tdd-e2e/scripts/e2e-gate.mjs    |  48 +++--  (F1, F5)
extensions/tdd-e2e/scripts/e2e-lint.mjs    | 164 +++++++++++---- (F1, F2, F3, F4)
extensions/tdd-e2e/scripts/lib/bundle.mjs  |  62 ++++++- (F5)
extensions/tdd-e2e/scripts/lib/config.mjs  | 118 ++++++++++---- (F1)
test/extensions/tdd-e2e-archive.test.ts    |   1 +    (F4 fixture)
test/extensions/tdd-e2e-gate.test.ts       | 163 +++++++++++++-- (F1, F5)
test/extensions/tdd-e2e-lint.test.ts       | 139 ++++++++++++-- (F1, F2, F3, F4)
```

## self-review

- **口径核对**：F1 严格按裁定 (a)——受信 ref 解析命令/策略，缺省 origin/main、不可解析回退 working-tree + warning、CI gate 步加参；被测代码/指纹/规划面未动（`computeInputKeyV1`/`computePlanningHash` 仍读工作树，契约一"候选 checkout 只提供被测代码与测试"）。`policyVersion` 在 lint/gate/复验三处统一为 `computePolicyVersion(…, policyRef)` 单口径。
- **fail-closed 方向**：显式 ref 不可解析 = exit 2（对齐 `--base` 先例）；ref 内配置坏 JSON = invalid-config FAIL；F4 未知 schema 不放行；F5 缺快照 bundle 不复用不绑定；F2 防 `skip_specs` 洗白。F3 两告警按设计明文"不拦截仅提示"，未改变任何判定/退出码（用例断言 aggregate/exit 不变）。
- **未越界**：未改 src/ 核心、schema instruction 文案、README；M1-M5 与延后项（lib/glob.mjs 去重、落位产物入库、gate 步骤名等）保持延后未动；`issue/` 队列未触碰（非本清单范围）。
- **已知边界（如实上报，非本次裁定范围）**：
  1. **dogfood 自举顺序**：本仓 `test:e2e` 是随本分支引入的（`origin/main` 现为 `b634b98`，其 package.json 无 `test:e2e`）。按契约一，`--policy-ref origin/main` 下本分支自己的 PR gate 会 `no-command` fail-closed（受信策略尚未含该命令）——这是契约一的固有语义，合并后 origin/main 即含命令、后续 PR 正常。合并期处置（人工放行首个 PR，或先向 main 落一份受信策略）属裁定所述"合并期运维清单（交用户）"。
  2. `diff-outside-inputs` 按字面口径对指纹输入集取补集（含规划目录路径），change 触碰型 diff 会常态出现该告警——按设计 §9.1"lint 对本次 diff 的文件落在 inputs 之外告警"实现，仅提示不拦截。
- **测试健康**：既有 123 用例全部保持通过（3 个单元断言随 `loadProjectConfig`/`discoverCommand` 返回形状扩展而同步预期，行为断言未放松）；新用例覆盖双 ref 仓库、回退 warning、平凡绿 5 形态、逃逸面正反例、banana/custom-flow schema、台账快照三态。
