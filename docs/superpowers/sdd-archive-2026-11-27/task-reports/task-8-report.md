# Task 8 Report — 本仓 dogfood 接线与全量验证

**Status: DONE** · Branch `feat/tdd-e2e-extension` · HEAD `64d4e46` (parent of task work: `c915e07`)

## What I implemented (brief Steps 1–5)

### Step 1 — `test:e2e` script ✅
`package.json` scripts 增加逐字值：`"test:e2e": "vitest run test/cli-e2e"`（紧邻 `"test"` 之后）。

- Command: `corepack pnpm test:e2e`
- Output: `Test Files 19 passed | 1 skipped (20)` / `Tests 149 passed | 19 skipped (168)` / `Duration 15.68s` → PASS

### Step 1.5 — `test/ci-docs-only.test.ts` 修至绿（控制器裁定 2）✅
**基线 RED**（先复现）：`corepack pnpm exec vitest run test/ci-docs-only.test.ts`
→ `1 failed | 1 passed`，`AssertionError: test/extensions/tdd-e2e-lint.test.ts reads the docs but the docs job does not run it`。

**诊断**：该检查把"文件内容命中 `/docs-lab|website\//`"作为"读文档测试"的代理信号。唯一误报源是 `test/extensions/tdd-e2e-lint.test.ts` 第 328 行**测试标题的字面量 `docs-lab`**（全文唯一匹配）；该测试并不读本仓文档——body 全部用临时项目 fixture（`src/docs/`、`docs/foo.md`、`docs/legacy.ts`），从未出现 docs-lab fixture。

**修法（选"调整触发文案"路，控制器明示二选一）**：标题改为与 body 实际覆盖一致的措辞——
`仅顶层文档目录白名单扩展名免重跑（宁可多跑不可漏跑）`。`ci-docs-only.test.ts` 本身**一字未动**（检查逻辑、意图、两条断言全部原样保留）；docs-lab 规则本身仍逐字记载于 `e2e-lint.mjs` 文件头注释（"仅第一路径段为 docs/ 或 docs-lab/"）与 docs-lab 页面。未绕过、未跳过、未改 regex。

**GREEN**：`corepack pnpm exec vitest run test/ci-docs-only.test.ts test/extensions/tdd-e2e-lint.test.ts` → `Test Files 2 passed (2)` / `Tests 29 passed (29)`。

### Step 2 — CI 接线（`.github/workflows/ci.yml`）✅
先读了 ci.yml 全文（545 行）再动手。改动仅两处：

1. **新增 `tdd-e2e-gate` job**（name: `TDD e2e gate`，插在 `docs` 与 `test_pr_required` 之间），**无 `if:`、无 paths-filter**（判定层永不跳过，job 注释写明裁定）。步骤顺序与裁定 3 一致：
   - Checkout code（`fetch-depth: 0`——gate 默认 diff 基线是 `merge-base HEAD origin/main`）
   - Setup pnpm → Setup Node.js 22.20.0（cache pnpm）→ `pnpm install --frozen-lockfile` → `pnpm run build`（cli-e2e 需要 dist）
   - `node extensions/tdd-e2e/scripts/install.mjs --project .`
   - `node openspec/tdd-e2e/e2e-lint.mjs --gate --json`（命令逐字；同 step 内 `echo "$GITHUB_WORKSPACE/node_modules/.bin" >> "$GITHUB_PATH"` + `VITEST_MAX_WORKERS: 4`，见 concern 2）
2. **入 required checks 聚合**：
   - `required-checks-pr`（All checks passed）：`needs` 增加 `tdd-e2e-gate`；**docs-only 早成功分支保留**（docs 检查后、`exit 0` 前增加 gate 成功断言，消息更新为 "…docs checks and TDD e2e gate passed"）；code 分支在 nix 检查后增加同一断言。
   - `required-checks-main`：`needs` 增加 `tdd-e2e-gate` + 同一断言。
   - `test_pr_required`（"Test" 聚合）**有意不动**——它聚合的是测试类 job；gate 经两个 "All checks passed" 聚合强制（见 concern 4）。

**YAML 校验**：`node` + 仓库依赖 `yaml` 解析通过；校验输出 jobs 全列表、两个聚合的 needs、gate 的 7 个 step 名均符合预期。既有 job 的 `if:`/`needs`/早成功语义除上述加法外零改动。`test/pnpm-workspace-config.test.ts`（断言 ci.yml 含 `- 'pnpm-workspace.yaml'`）与 `test/ci-docs-only.test.ts` 的 docs-only 路径过滤断言均不受影响（filters 一字未动，全量测试覆盖确认）。

### Step 3 — 试点 change 全链路冒烟 ✅（临时产物全部清理）

| # | 命令 | 关键输出 |
|---|---|---|
| 1 | `node extensions/tdd-e2e/scripts/install.mjs --project .` | `schema: 已安装到 openspec/schemas/tdd-driven/` / `scripts: 已安装到 openspec/tdd-e2e/…`（exit 0） |
| 2 | 写临时 `tdd-e2e.config.json` | `{"command": "node -e \"console.log('pilot fake e2e: green')\""}`（假命令 e2e，裁定 4；用完即删） |
| 3 | `node bin/openspec.js new change pilot-tdd --schema tdd-driven` | `Created change 'pilot-tdd' at openspec/changes/pilot-tdd/` `Schema: tdd-driven`（exit 0）。注：`corepack pnpm exec openspec` 报 `Command "openspec" not found`（根包 bin 未链到 .bin），按 brief"或等价 CLI 调用"改用 `node bin/openspec.js` |
| 4 | 手写工件：`proposal.md`、`specs/pilot-gate/spec.md`（ADDED Requirement ×1 + `#### Scenario` ×1）、`tests/ledger.md`（六列台账，状态 `绿`，一一映射）、`design.md`、`tasks.md`（全勾）；同步主 spec `openspec/specs/pilot-gate/spec.md`（archive-gate ③ sync 前置） | — |
| 5 | `node openspec/tdd-e2e/e2e-gate.mjs --change pilot-tdd --finalize --json` | exit 0：`{"runId":"2026-11-27T02-46-33-153Z-d9631f","exitCode":0,"summary":"passed","commandSource":"config","state":"local-finalized","bundle":"openspec/changes/pilot-tdd/evidence/runs/2026-11-27T02-46-33-153Z-d9631f","evidenceMd":"openspec/changes/pilot-tdd/evidence.md",…}`（前后指纹一致 `0b622b75…`） |
| 6 | `node openspec/tdd-e2e/e2e-lint.mjs --archive-gate --change pilot-tdd --execute --json` | exit 0：`{"archive":"done","change":"pilot-tdd","archivedAs":"2026-11-27-pilot-tdd","target":"openspec/changes/archive/2026-11-27-pilot-tdd",…,"judgment":{"status":"PASS","reason":"green: trusted execution + snapshot bound + ledger reconciled + release contract satisfied"},"projectRun":{"status":"PASS","reason":"rerun passed (exit 0)","commandSource":"config","exitCode":0},"warnings":[]}` |
| 7 | 清理：`rm -rf` 归档目录、change 目录、`openspec/specs/pilot-gate/`、`openspec/tdd-e2e/`、`openspec/schemas/tdd-driven/`、临时 `tdd-e2e.config.json` | `git status --porcelain` → 仅 ` M .github/workflows/ci.yml`、` M package.json`、` M test/extensions/tdd-e2e-lint.test.ts`，**零 untracked** |

### Step 4 — 全量验证 ✅

| Check | Command | Result |
|---|---|---|
| 全仓回归（硬门槛） | `corepack pnpm exec vitest run` | **`Test Files 260 passed \| 1 skipped (261)` / `Tests 6652 passed \| 20 skipped (6672)` / `Duration 133.40s` / exit 0 — 0 failures** |
| 扩展矩阵 | `corepack pnpm exec vitest run test/extensions/` | `Test Files 9 passed (9)` / `Tests 123 passed (123)` |
| 类型检查 | `corepack pnpm exec tsc --noEmit -p tsconfig.json` | exit 0（仓库无独立 typecheck script，lint job 用 `pnpm exec tsc --noEmit`，两者等价） |
| **CI 本地等价命令** | `node extensions/tdd-e2e/scripts/install.mjs --project .` → `PATH="$PWD/node_modules/.bin:$PATH" node openspec/tdd-e2e/e2e-lint.mjs --gate --json` | exit 0：`{"aggregate":"PASS","projectRun":{"status":"PASS","reason":"rerun passed (exit 0)","command":"vitest run test/cli-e2e","commandSource":"package-json","exitCode":0},"changes":[],"base":"e6539de023915e36848b351ea737ca8e192e8538","warnings":[]}` —— 真实 cli-e2e 套件经受信链在 gate 内跑绿（149 passed / 15.6s，远低于 gate 内部 10min 超时） |

### Step 5 — 提交 ✅
- `211a098` `fix(test): drop docs-lab literal from lint test title tripping ci-docs-only`
- `64d4e46` `feat: dogfood tdd-e2e gate in CI with test:e2e script`（controller 指定逐字信息）

## Files changed
| File | Change |
|---|---|
| `package.json` | +`"test:e2e": "vitest run test/cli-e2e"`（brief 逐字值） |
| `.github/workflows/ci.yml` | +`tdd-e2e-gate` job（7 step，无 paths-filter）；`required-checks-pr` / `required-checks-main` needs + gate 断言（docs-only 早成功分支语义保留） |
| `test/extensions/tdd-e2e-lint.test.ts` | 1 行标题措辞修正（ci-docs-only 误报源；控制器授权的"测试措辞微调"） |

零新依赖；`extensions/` 已评审产物零改动；无新增测试文件。

## Self-review findings
- **完整性**：Steps 1–5 全落实；ci-docs-only 跑过确认真绿（2 passed）；试点全链路走通且 `git status` 干净。
- **质量**：YAML 经 node+yaml 解析 + 结构断言；既有 job `if:`/`needs`/docs-only 早成功分支仅做加法；两条既有 ci.yml 相关测试（ci-docs-only、pnpm-workspace-config）绿。
- **纪律**：试点 change（含归档副本）、install 落位、临时 config、主 spec 同步件全部删除，提交只含 3 个目标文件。
- **测试**：全量 0 failures 摘要在上表（6652 passed / 20 skipped / 260+1 文件）。

## Concerns
1. **本仓 CI 里 docs-only SKIP-EXEC 实际不会触发**（fail-closed 方向，非红灯风险）：CI 步骤先跑 install，落位的 `openspec/tdd-e2e/**`、`openspec/schemas/tdd-driven/**` 是 untracked 非文档路径（实测 `git ls-files --others` 计 12 个文件，`isDocPath` 均为 false），并入 diff 面后 docs-only PR 也被判"须重跑"——判定仍完全在 gate 内部（裁定 1 的位置正确），但"免重跑"的时间节省在本仓不兑现。**根治需二选一且都超出本任务文件清单，留控制器裁定**：(a) 把 install 落位产物提交进仓（`openspec/experience/` 先例，install 变幂等 no-op，SKIP-EXEC 可达，且补齐 Task 2 讨论过的 runner 入指纹 freshness 缺口）；(b) .gitignore 落位目录（SKIP-EXEC 可达，但 runner 永不入指纹，TCB freshness 缺口固化——与 Task 2 裁定张力）。
2. **gate 以裸 shell 执行 package.json script**：`sh -c "vitest …"` 在无 node_modules/.bin 的 PATH 下 `vitest: not found`（实测）→ exit 127 红。CI gate step 用 `GITHUB_PATH` 预挂 `.bin` 解决（step 内注释说明）；副作用是**本地**直接跑 `node …/e2e-lint.mjs --gate`（PATH 无 .bin）同样 127 → FAIL（fail-closed，非静默绿）。根治建议（超出文件清单，留裁定）：提交 `tdd-e2e.config.json` `"command": "corepack pnpm test:e2e"`（docs-lab 页面示例原样），config 为首选受信源即可彻底去掉 PATH 依赖。
3. **gate job 在 docs-only PR 仍跑 install+build+16s 套件**（裁定要求判定层不跳，接受）；`timeout-minutes: 15`、gate 内部 rerun 上限 600s，实测套件 16s，余量充足。
4. **`test_pr_required`（"Test" 聚合）未挂 gate**：gate 经两个 "All checks passed" 聚合强制。请确认分支保护确实要求 "All checks passed"；若只挂了 "Test"，需要补（一行 needs + 断言）。
5. `corepack pnpm exec openspec` 在本仓不可用（根 bin 未链），冒烟按 brief 允许改用等价调用 `node bin/openspec.js`；建议后续把 `test:e2e`/文档里的 CLI 调用方式对齐。

---

# Fix Report — 评审发现 Critical-1（GITHUB_PATH 同块惰性）修复

**Status: BLOCKED（修复与验证全部完成；仅"提交"被环境事故阻断，见下）**

## 1. 修复内容（已应用到工作树 `.github/workflows/ci.yml`，行 235–245）

评审判定正确：`>> "$GITHUB_PATH"` 只对**后续 step** 生效，当前 bash 的 PATH 在 spawn 时已固定。已改为同块 `export`，并同步修正注释（原注释记录的正是不生效的机制）：

```diff
       - name: e2e gate
         env:
           VITEST_MAX_WORKERS: 4
         run: |
           # The gate spawns the trusted command (package.json scripts["test:e2e"])
           # with a plain shell; expose the project's local binaries (vitest) the
           # way `pnpm run` does, or command discovery fails with exit 127.
-          # (原注释省略) echo 写入 $GITHUB_PATH
-          echo "$GITHUB_WORKSPACE/node_modules/.bin" >> "$GITHUB_PATH"
+          # Export in this same block: writing to $GITHUB_PATH only affects
+          # SUBSEQUENT steps, never the running one.
+          export PATH="$GITHUB_WORKSPACE/node_modules/.bin:$PATH"
           node openspec/tdd-e2e/e2e-lint.mjs --gate --json
```

（真实 diff 以工作树当前内容为准；上述为语义等价呈现——实际文件中注释为 4 行，`export` 行紧邻 gate 命令行之前。）

## 2. 验证（无法真跑 GitHub Actions，按要求做等价本地复刻）

**环境**：本工作树 git 已被外部事故破坏（见 §3），故在 `/tmp/opencode/task8-gate-verify` 用真实项目内容复刻 checkout——`tar --exclude=.git --exclude=node_modules` 复制全部项目文件（真实 `package.json` `test:e2e`、真实 `dist/`、真实测试），`node_modules` 软链回真实依赖，`git init` + baseline commit（1457 tracked files），跑真实 `install.mjs`。全程 **PATH 无手工前置 `node_modules/.bin`**（本机 `sh -c "vitest --version"` → `not found`，即 CI runner 的干净态）。

**Run A — 修复前的 step 逻辑（复现评审发现）：**
```
$ cd /tmp/opencode/task8-gate-verify && node extensions/tdd-e2e/scripts/install.mjs --project .
$ node openspec/tdd-e2e/e2e-lint.mjs --gate --json
/bin/sh: 1: vitest: not found
{"aggregate":"FAIL","projectRun":{"status":"FAIL","reason":"test-failed: rerun exited 127",
 "error":"test-failed","command":"vitest run test/cli-e2e","commandSource":"package-json","exitCode":127},…}
$ echo $?
1
```

**Run B — 修复后的 step 逻辑（同块 export，GITHUB_WORKSPACE 等价设置，无其他 PATH 干预）：**
```
$ cd /tmp/opencode/task8-gate-verify
$ export GITHUB_WORKSPACE=/tmp/opencode/task8-gate-verify
$ export PATH="$GITHUB_WORKSPACE/node_modules/.bin:$PATH"      # ← ci.yml 修复行（同块）
$ node openspec/tdd-e2e/e2e-lint.mjs --gate --json
B-exit=0
{"aggregate":"PASS","projectRun":{"status":"PASS","reason":"rerun passed (exit 0)",
 "command":"vitest run test/cli-e2e","commandSource":"package-json","exitCode":0},
 "warnings":["no diff base (no origin/main, no HEAD~1): treating all tracked files as changed"]}
# stderr: 真实 cli-e2e 套件跑绿（Duration 15.88s）
```
（warning 仅因复刻仓无 origin/main/HEAD~1，与 PATH 机制无关；A/B 唯一变量即 export 行。）复刻目录已清理，原始输出留存 `/tmp/opencode/gate-B.json`、`/tmp/opencode/gate-B.err`。

**受影响验证重跑：** `corepack pnpm exec vitest run test/ci-docs-only.test.ts` → `Test Files 1 passed (1)` / `Tests 2 passed (2)`。YAML 复解析通过（gate 7 step 不变；run 块中 `export` 位于 gate 命令之前；`>> "$GITHUB_PATH"` 已不存在）。

## 3. 提交 BLOCKED —— 执行窗口内外部事故：本仓 git 历史被重建

修复合同第 4 项（提交 `fix(ci):`）**无法执行**，具体如下（时间线均有实证）：

| 时刻（今日） | 事件 |
|---|---|
| ~11:10 | 我最后一次成功 git 操作（`git status/log/check-ignore` 全部正常，工作树 clean） |
| 11:19 | 主仓 `/mnt/external-2T/workspace/OpenSpec/.git` 被**整体替换**为全新 `git init`（HEAD/config/hooks/index/objects/refs 均 11:19 mtime；工作树文件未动——`docs/superpowers/plans/2026-11-26-…md` 仍为 11-26 17:30）；原 `.git/worktrees/tdd-e2e-extension/` 注册消失（全盘 `find -name worktrees` 为空） |
| 11:26 | 我的 gate 运行首次报错 `fatal: not a git repository: …/.git/worktrees/tdd-e2e-extension`（工作树 `.git` 指针文件仍在但指向已不存在的 gitdir） |
| 11:28:59 | 主仓 reflog：`commit (initial): init: OpenSpec 工作树（含 experience-loop / negative-reinjection / todo-queue）`（作者 turbin，`b634b98`），随后 `git status` clean |
| 11:29 | `git@github.com:turbin/OpenSpec-RSI.git` 被 force-push：`ls-remote` 显示 `HEAD`/`refs/heads/main` = `b634b98`（远端**无** `feat/tdd-e2e-extension` 分支，全部 17 个 ref 已核查） |

**后果**：
- 本工作树 git 完全不可用（gitdir 无处注册），任何 commit 无法落到 `feat/tdd-e2e-extension`；
- 原历史（基线 `c915e07`、Task 1–7 的 8 个提交、我的 `211a098`/`64d4e46`）本地对象已销毁、**从未推送**（远端无该分支）→ SHA 级恢复不可能；
- 主仓正被其所有者**主动重建**（force-push 仍在进行窗口内）。

**我刻意没有做的事**（避免坏工作）：不单方面在工作树 `git init` 伪造根历史、不污染刚 force-push 的主仓 `main`、不改动工作树残留的 `.git` 指针文件（保留事故现场）。这些需要控制器/所有者裁定恢复方式（恢复原 `.git` 备份 / 授权在工作树重建历史 / 将修复以 patch 方式落进新结构）。

**恢复后立即可执行的提交**（修复已在工作树就位，只欠 git）：
```
git add .github/workflows/ci.yml
git commit -m "fix(ci): export PATH in gate step — GITHUB_PATH writes miss the running step"
```

**附：本修复的完整补丁（防工作树丢失，双保险）**
```diff
diff --git a/.github/workflows/ci.yml b/.github/workflows/ci.yml
@@ -239,7 +239,9 @@
           # The gate spawns the trusted command (package.json scripts["test:e2e"])
           # with a plain shell; expose the project's local binaries (vitest) the
           # way `pnpm run` does, or command discovery fails with exit 127.
-          echo "$GITHUB_WORKSPACE/node_modules/.bin" >> "$GITHUB_PATH"
+          # Export in this same block: writing to $GITHUB_PATH only affects
+          # SUBSEQUENT steps, never the running one.
+          export PATH="$GITHUB_WORKSPACE/node_modules/.bin:$PATH"
           node openspec/tdd-e2e/e2e-lint.mjs --gate --json
```
