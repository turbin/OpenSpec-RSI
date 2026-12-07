# Task 5 Report — `e2e-lint.mjs --gate` 权威判定

**Status:** DONE（含 self-review fix round：enforce all-changes 台账让步分支）
**Commit:** `f4763f7` feat(ext): e2e-lint --gate authoritative judgment with decision table
**Branch:** feat/tdd-e2e-extension（worktree adc547）

## What I implemented

### `extensions/tdd-e2e/scripts/e2e-lint.mjs`（新建，零依赖 ESM，~830 行）

CLI：`node e2e-lint.mjs --gate [--change <name>] [--project <root>] [--base <ref>] [--schema <name>] [--json] [--timeout <ms>]`。
stdout JSON = `{ aggregate, projectRun, changes: [{name, status, reason, diagnostics?}], base, warnings }`（三态输出分离，additive 字段仅 base/warnings/diagnostics）。
退出码 0 ∈ {PASS, EXEMPT, NOT_APPLICABLE}，1 = FAIL，2 = 用法错误。"未执行"永不记 PASS。

**判定顺序（裁定 5 逐字；每步 fail-closed）：**

1. **① 有效 schema 解析**：显式覆盖（`--schema`，受信输入）→ change 元数据 `schema:` → 项目默认（openspec/config.yaml 顶层 `schema:` 标量）→ `spec-driven`。**元数据无效 = FAIL 独立错误路径**（`.openspec.yaml` 不可读/解析失败、`schema` 空值 → `invalid-metadata`，无 enforce 也 FAIL）；**缺失 + `enforce: tdd-driven-only` → FAIL `schema-bypass`**（schema 绕行防御）；`enforce` 取值非法 → fail-closed `invalid-config`。
   **元数据编辑规则**（设计判定表）：修改既有 change 的 `schema`/`x-tdd-e2e.skip`/`x-tdd-e2e.skip_reason` 须授权记录，未授权 → FAIL `unauthorized-metadata-edit`（在执法范围判定**之前**，防"改成 spec-driven 脱管"）；新建 change 自带元数据合法（基线中无该文件即跳过）。
2. **② 受检集合**（diff 涉及 change 身份决策）：diff = base 对工作树 ∪ 未跟踪未忽略文件，剔除 change 内生成路径（evidence/、deliverables/、.staging/、evidence.md 投影）。身份：当前存在的按**当前名**受判（新增/触碰/**迁移按迁移后身份**，含新归档 `archive/YYYY-MM-DD-<name>` 两段式身份）；全部删除且无残留 → `deleted-clean` NOT_APPLICABLE；tracked 全删但留生成记录残片 → FAIL `incomplete-deletion`（删除须确认清理完整）；空集合 → 无对账项。
3. **③ EXEMPT 授权**：skip 声明（`x-tdd-e2e.skip: true` + 非空 `x-tdd-e2e.skip_reason`）→ 读受信授权记录（见下"关键决策"）；有效 → EXEMPT（独立结果，免重跑）；身份命中但快照不符/范围不覆盖 → FAIL `authorization-stale`；**裸 glob/名称条目只筛候选不作授权** → FAIL `unauthorized-skip`；skip 无 reason 不构成声明，照常收门禁。
4. **④ 项目级重跑**：docs-only（diff ⊂ 文档路径，openspec/ 规划面不算文档）→ **SKIP-EXEC（非 PASS）**；全部在范围 change EXEMPT 且非文档触碰都在豁免 change 内 → 免重跑（凭授权记录）；否则**必须真实重跑**（code-only/涉 change）。**裁定 1 执法点**：只接受 trusted 源命令（config → package-json）；发现链只落到 change-metadata → FAIL **`no-trusted-command`**（命令不执行，staging `commandSource` 不作信任输入）；全空 → FAIL `no-command`。前后指纹不一致 → `stale-inputs` 作废；超时 = 红（默认 600s，`--timeout` 可调）。
5. **⑤ 快照绑定（裁定 3）**：从最终候选重算组合键 v1（`computeInputKeyV1` ⊕ `computePlanningHash` ⊕ policyVersion，与 gate finalize 同公式）与 bundle 记录比对；最新 bundle 失配形态给诊断：`no-evidence` / `evidence-incomplete` / `evidence-red` / `manifest-invalid` / **`stale-inputs`**（键不一致 = 陈旧 = FAIL）。同时承担 Task 4 minor 的内容复验（verifyBundle 只做结构校验）。
6. **⑥ 台账对账**：场景 = specs delta 中 `### Requirement:` 下**任意非围栏 `####` 子标题**（与 `requirement-blocks.ts` 语义一致：不限字面 `Scenario:`，ATX 闭合 # 串与 `Scenario:` 前缀按核心口径剥除，围栏内 h4 不算）；台账 = tests/*.md 六列表格（能力/需求/场景/用例/测试路径/状态），一场景一条目、条目内多行用例合法；**拒未知引用**（`ledger-unknown-scenario`）、**拒同名场景**（同 capability+requirement 下重名 → FAIL + diagnostics）、**拒映射缺失**（`ledger-unmapped-scenario`）；**台账全绿 ⇔ evidence 绿**（绿 bundle 下仍有计划/红 → `ledger-not-green`）；无 delta/零场景 → `skip_specs: true` 记 NOT_APPLICABLE、否则 FAIL `no-scenarios`；skip_specs 只免场景对账，不免项目级 e2e。
7. **⑦ 发布契约**：`produces` 齐全（glob 感知）→ 否则 FAIL `missing-produces`；制品清单**内容复验**（record.artifacts 逐件重算 sha256/size 比对）→ 否则 FAIL `manifest-mismatch`。
8. **聚合取最差项**（裁定 8）：任一 FAIL（项目级或逐 change）→ FAIL；否则任一 EXEMPT → EXEMPT（豁免独立结果，不与测试绿混记）；否则项目级 PASS → PASS；否则（SKIP-EXEC + 无 FAIL/EXEMPT，含空集合）→ NOT_APPLICABLE。该公式逐格满足真值表：docs-only 空集合 → NOT_APPLICABLE；code-only 重跑绿 → PASS；EXEMPT → EXEMPT；一 change FAIL → FAIL。

**--base（裁定 2）**：显式 `--base <ref>`（不可解析 → usage exit 2）> `git merge-base HEAD origin/main` > `HEAD~1`（记 warning）> 全部文件视为变更（fail-closed 兜底）。merge queue = 合成结果（工作树/HEAD）vs 目标分支基线（CI 显式传）。

### `test/extensions/tdd-e2e-lint.test.ts`（新建，25 用例）

brief 8 条 P0 用例逐字落地 + 真值表全分支补齐（含裁定点）：

| 组 | 用例 |
|---|---|
| ① | 元数据无效/缺失×enforce=tdd-driven-only FAIL（4 子用例：文件缺失/schema 键缺失/空值/不可读目录）；enforce 非法值 fail-closed；有效 schema 解析顺序（--schema 显式覆盖）；**元数据编辑规则**（脱管企图 FAIL + 新授权放行） |
| 真值表 | docs-only → SKIP-EXEC + NOT_APPLICABLE + HEAD~1 回退 warning；code-only 必跑（**调用计数**证明真实执行）+ 红灯 FAIL；PASS 基线（受信执行+快照绑定+对账+契约）；merge queue（合成结果 vs 目标分支基线） |
| ② | 迁移按迁移后身份（含新归档 `archive/2026-11-27-c1`，旧身份 deleted-clean）；删除清理完整（干净删除 NA / 生成残片 FAIL） |
| ③ | EXEMPT：glob 不授权 FAIL、快照不符 FAIL `authorization-stale`、有效授权 EXEMPT+免重跑（命令未执行）、记录缺批准人 FAIL；skip 无 reason 不豁免（0-task 受限） |
| ④ | no-trusted-command（**断言命令未执行**）；no-command fail-closed |
| ⑤ | finalize 后改 src → stale-inputs；改台账 → stale-inputs（规划面入键）；移动 bundle 文件 → 旧检查不放行 |
| ⑥ | 未知场景引用/场景重名（含诊断）/映射缺失 3 子用例；台账非全绿 FAIL；零场景按 skip_specs 判 NA 或 FAIL |
| ⑦ | produces 缺件 FAIL；制品清单内容复验 FAIL（未跟踪制品改内容） |
| 聚合 | 一 change FAIL → aggregate FAIL（双 change，逐 change 状态断言） |
| 其他 | enforce all-changes（全员收门禁、无 tests 工件不欠台账、tdd-driven 仍欠台账 3 子用例）；非 --json 人类可读 + 缺 --gate/坏 --base usage exit 2 |

## Test results

- `corepack pnpm exec vitest run test/extensions/tdd-e2e-lint.test.ts` → **25/25 PASS**（提交前）
- 邻域全量 `corepack pnpm exec vitest run test/extensions/` → **7 文件 106/106 PASS**（81 既有 + 25 新增，无回归）
- 输出干净：无杂音、子进程输出走 stderr、stdout 仅 JSON/摘要行。

## TDD Evidence

**RED**（Step 2，实现前）：
```
$ corepack pnpm exec vitest run test/extensions/tdd-e2e-lint.test.ts
 FAIL  test/extensions/tdd-e2e-lint.test.ts
      Tests  24 failed (24)          # e2e-lint.mjs 尚未创建：spawn 后 stdout 空 → JSON null，
                                      # 断言 TypeError/expected 1 to be 0 全线失败
 Test Files  1 failed (1)
```
预期原因：`extensions/tdd-e2e/scripts/e2e-lint.mjs` 是本任务待创建文件，判定表所有分支无实现可走。
（写测试时先修了 2 处测试脚手架自身的 git 调用错误——commit message 未加引号、merge 缺 committer、git mv 缺父目录——修后 RED 纯化为"实现缺失"。）

**GREEN**（Step 4，实现后）：
```
$ corepack pnpm exec vitest run test/extensions/tdd-e2e-lint.test.ts
 Test Files  1 passed (1)
      Tests  25 passed (25)
$ corepack pnpm exec vitest run test/extensions/
 Test Files  7 passed (7)
      Tests  106 passed (106)
```

**变异抽查**（证明测试抓行为而非仅抓导入；均还原后复跑 GREEN）：
- 变异 A：聚合忽略逐 change FAIL（`if (projectRun.status === 'FAIL') return 'FAIL'`）→ **10+ 用例 FAIL**（元数据/EXEMPT/快照/对账/聚合组全红）✓
- 变异 B：快照绑定恒通过（`if (!bound.ok) failures.push(...)` → `if (false)`）→ **4 用例 FAIL**（stale-inputs×2、bundle 移动、0-task no-evidence）✓
- 变异 C：裸 glob 条目当作授权记录 → **EXEMPT 组 FAIL**（glob 不授权被击穿）✓

## Files changed

- **create** `extensions/tdd-e2e/scripts/e2e-lint.mjs`
- **create** `test/extensions/tdd-e2e-lint.test.ts`
- 提交：`f4763f7`（2 files, +1784）；未动 gate/config/fingerprint/bundle/schema、零新依赖（node 内置 + ./lib）

## 关键决策（brief/裁定未钉字面的实现选择，供评审复核）

1. **受信授权记录编码**（最重要）：Task 3 的 `loadProjectConfig` 把 allowlist 钉为 `string[]` 且本任务禁改 config.mjs，故 allowlist 条目 = **JSON 对象字符串**：`{"change":"<身份>","snapshot":"<受审快照 hash>","scope":["<glob>",…],"approver":"<批准人>"}` 四字段齐全才构成记录；解析失败/字段缺失 = 裸条目（只筛候选，不作授权）。若控制器另有约定编码（如 key=value 串），只影响 parseAuthRecord 一处。
2. **受审快照 hash = `computePlanningHash(changeDir)`**（change 规划面 specs/**、tests/**、.openspec.yaml 的内容 tree-hash）：受审对象是 change 自身快照；不含授权记录本身（无自指环）；改 delta/台账/元数据 = 授权失效（"修改豁免原因 = 新授权"）；移路径（归档/迁移）经身份不匹配失效。用全仓指纹做快照会因 allowlist 写入 tdd-e2e.config.json（入指纹+policyVersion）自指死锁，故不取。
3. **文档路径定义**（docs-only 判定）：`openspec/**` 一律不算文档（change 规划面触碰必须收门禁）；其余 .md/.mdx/.rst/.adoc/.txt、docs/ 与 docs-lab/ 下任意文件、LICENSE/NOTICE/CHANGELOG 等根文件。混合 PR（docs+代码/规划）必须全跑。
4. **聚合公式**：FAIL > EXEMPT > PASS，SKIP-EXEC 记"不可 PASS"贡献 NOT_APPLICABLE；NOT_APPLICABLE 项不拖累（code-only 行"空集合 NOT_APPLICABLE / 重跑绿才 PASS"两格同时成立的唯一解释）。该公式逐格命中真值表全部规定格。
5. **删除身份的"清理完整"**：tracked 非生成文件全删但生成记录（evidence/ 等）残留 → FAIL `incomplete-deletion`；全部干净消失 → NOT_APPLICABLE `deleted-clean`；仍有非生成文件 → 按现存身份正常受判（部分删改是编辑不是删除）。
6. **新归档身份**：`openspec/changes/archive/YYYY-MM-DD-<name>` 显式进受检集合（"含新归档"，防归档绕门禁），按迁移后身份受判；bundle 随目录移动后组合键不变（规划面 hash 是内容制）→ 快照绑定继续有效。
7. **元数据编辑规则**（设计判定表"元数据编辑规则"行，裁定 5 未复述但属真值表）：已实现并测试（脱管企图 FAIL / 新授权放行）。
8. **--schema / --timeout**：裁定 7 的"显式覆盖"需要一个受信入口 → `--schema`（CLI = 受信输入）；`--timeout` 对齐 gate 参数面（超时=红）。均为 brief CLI 行之外的最小扩展。
9. **非 tdd-driven 收门禁口径**：`enforce: all-changes` 下全员要绿证据（⑤⑦+项目级重跑），但无 tests 工件的 schema 不欠台账（⑥ 整体免除，不因零场景 FAIL）——裁定 7"不强求补台账"字面。

## Self-review findings（已修复）

- **发现并修复（真实缺口）**：`enforce: all-changes` 的台账让步（"不强求无 tests 工件的 schema 补台账"）最初未实现——battery 对非 tdd-driven 的 change 也跑台账对账（零场景会误 FAIL）。已修：⑥ 仅对 effective schema = tdd-driven 执行；补 3 子用例测试（all-changes×spec-driven 无台账 PASS、无证据 FAIL、tdd-driven 零场景仍 FAIL）。
- **发现并修复**：`walkFiles` 空 relBase 产生前导 `/`，capability 与行引用全失配（PASS 基线 RED）→ 修相对路径拼接。
- **发现并修复**：JSDoc 注释里写 `tests/**/*.md`，`**/` 提前终结块注释 → 语法错误（整脚本不可加载）→ 改措辞。
- **完整性**：判定顺序 ①→⑦ 每步有实现+测试；聚合最差项语义逐格对表；三态输出与退出码符合裁定 8。
- **纪律**：只建 brief 两文件；未写 --archive-gate（Task 6）；未改 gate/config/fingerprint/bundle/schema；零新依赖；无 TODO/占位。
- **TDD**：RED（24 失败）+ GREEN（25 过）+ 3 组变异抽查证据齐全；测试输出干净。

## Concerns（供控制器裁定）

1. **allowlist 记录编码**（决策 1）是补钉而非裁定：若格式另有约定需回改（单点）。
2. **受审快照 hash 取规划面**（决策 2）：若裁定本意是"全仓内容 hash（排除授权记录）"，Task 2 指纹无排除参数、需扩接口才能无自指地实现——当前取规划面可自洽落地。
3. **"一场景一条目"的解释**：实现允许同场景多行（多用例，模板原文"该场景在台账中占多行"），只拒行引用未知/场景重名；若裁定要求严格一条目一行，需收紧。
4. **元数据编辑规则**（决策 7）超裁定 5 复述范围（但属设计判定表明文），已实现；若判 YAGNI 可拆除（独立检查点，~40 行）。
5. **非 tdd-driven 在 all-changes 下仍要求绿 bundle**（决策 9）：按"全员收测试门禁"+仅台账让步的字面；若本意是只收项目级重跑、逐 change 只管 tdd-driven，需放宽 ⑤⑦。
6. **空 diff（无基线/单提交仓）**按空集 docs-only 处理 → SKIP-EXEC + NOT_APPLICABLE；"--base 指向自身"可伪造空 diff，信任边界按契约一归受信 workflow（R13/R15 残余，与设计一致）。

---

## Fix round（评审 Important 项：docs-only 目录匹配过宽）— commit `3ea5f15`

**发现（逐字核对属实）**：`isDocPath` 对**任意深度**的 `docs`/`docs-lab` 目录段做匹配且不要求扩展名 → `src/docs/generator.ts`、`lib/docs/api.js` 等纯代码被归为文档 → `decideRerun` 免重跑 → projectRun SKIP-EXEC、changes 空 → 聚合 NOT_APPLICABLE exit 0，零测试执行。代码借目录命名规避了裁定 5"code-only → 必须重跑"与"混合 PR 必须全跑"。

**修复（落实审查者修法，逐字）**：
1. **锚定第一路径段**：仅 `parts[0] === 'docs' || parts[0] === 'docs-lab'` 的目录规则保留；深层 `src/docs/` 永不算。
2. **扩展名白名单 fail-closed**：文档路径还须扩展名 ∈ `{.md,.mdx,.markdown,.txt,.rst,.adoc,.png,.jpg,.jpeg,.gif,.svg,.webp,.ico,.pdf}`；白名单外（.ts/.js/.yml/无扩展名等）一律不算 docs-only → 强制重跑。原实现的"任意 .md 按扩展名即算文档"与根级 LICENSE 类名规则**一并移除**（宁可多跑不可漏跑：`.md` 亦可能是测试读取的 fixture，docs 目录之外不再有免重跑面）。

**覆盖测试（新增 1 用例 3 子用例，评审要求 ①②③ 逐字）**：
- ① `src/docs/generator.ts` 单独变更 → 非 docs-only：`projectRun.status === 'PASS'` + `ran.log === 'x'`（调用计数证明真实重跑）+ aggregate PASS；
- ② 顶层 `docs/foo.md` 单独变更 → docs-only：`SKIP-EXEC` + aggregate `NOT_APPLICABLE` + 命令未执行（`ran.log` 不存在）；
- ③ 顶层 `docs/legacy.ts` → 白名单外：强制重跑（同 ① 断言）。

**TDD 证据**：
- RED（修前）：`corepack pnpm exec vitest run test/extensions/tdd-e2e-lint.test.ts -t "docs-only 路径过滤"` → **FAIL** `expected 'SKIP-EXEC' to be 'PASS'`（子用例 ①，即评审所述绕行路径）；
- GREEN（修后）：
  ```
  $ corepack pnpm exec vitest run test/extensions/tdd-e2e-lint.test.ts
   Test Files  1 passed (1)
        Tests  26 passed (26)
  $ corepack pnpm exec vitest run test/extensions/
        Tests  107 passed (107)      # 7 文件，邻域无回归
  ```

**影响面**：仅 `isDocPath` 一处 + 测试；判定表其余分支、JSON 形态、退出码不变。既有 docs-only 用例（`docs/guide.md`）在新规则下仍绿。行为收紧方向 = fail-closed（多跑不漏跑）。

**注**：按此严格口径，根级 `README.md`/`CHANGELOG.md` 变更不再算 docs-only（强制重跑）。这是"宁可多跑不可漏跑"与规则 1 字面（仅顶层 docs//docs-lab/ 才可能是文档路径）的一致结论；若控制器希望根级 .md 文档仍免重跑，属一处白名单扩权（把根级 .md 纳入），可后续裁定。
