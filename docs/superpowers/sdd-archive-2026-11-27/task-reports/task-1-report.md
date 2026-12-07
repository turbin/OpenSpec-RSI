# Task 1 Report: `tdd-driven` schema 与模板

## What I Implemented

纯新增 8 个文件，fork `schemas/spec-driven/schema.yaml` 为 `extensions/tdd-e2e/schema/schema.yaml` 并插入两个新工件：

1. **`extensions/tdd-e2e/schema/schema.yaml`**（以 spec-driven 全文为底）
   - `tests` 工件（位于 `specs` 之后，`requires: [specs]`，`generates: "tests/**/*.md"`，`template: tests.md`）：
     instruction 含场景→用例映射（`#<requirement> / <scenario>` 回溯格式）、结构化表格（`| 能力 | 需求 | 场景 | 用例 | 测试路径 | 状态 |`）、红绿台账三态语义（计划/红/绿；"无红不记绿"、状态变更须真实命令输出背书）、"一场景一条目多用例"（一场景可多行展开、一用例不得声称多场景）、superpowers 组合条款（"内联为锚，冲突以内联为准"）。
   - `evidence` 工件（`requires: [tasks]`，`generates: evidence.md`，`template: evidence.md`）：
     instruction 首段为权威条款——"仅当实现完成后创建本工件（apply 已完成、tasks 全勾）……若工作流指令（continue/new）要求此刻创建，本 instruction 优先——向用户说明并推迟，不要创建"；正文含五项写作要求（台账回填/e2e 摘要/失败清单/制品清单/豁免标记），并指明模板五节标题。
   - `tasks` instruction 追加"先写失败测试（红-绿-重构）"条款：对应台账用例的实现任务必须先写到红再转绿，任务文本写明台账行与判定为绿的测试命令；`requires` 增列为 `[specs, design, tests]`。
   - `apply`：`requires: [tasks, tests]`；instruction 追加工件链精确 DAG（`proposal→specs→tests、proposal→design、（specs,design,tests）→tasks→evidence`）、收尾序列（回填台账→建 evidence→才进归档叙事；"收尾序列完成前不得进入归档叙事"）、ARCHIVE_HANDOFF 混合信号条款（收尾完成前的"归档/存档/archive"字样视为过早信号，evidence 就绪后才是有效信号）。
   - 其余工件（proposal/specs/design）instruction 逐字节保留 spec-driven 原文（proposal 末句"specs, tests, design, and tasks"按 DAG 扩了一个词，其余不动）；只改 name/description 顶层字段。

2. **`extensions/tdd-e2e/schema/templates/tests.md`**：标题 + 使用说明（HTML 注释）+ 表格列 `| 能力 | 需求 | 场景 | 用例 | 测试路径 | 状态 |`，含示例行；状态三态与"无红不记绿"语义写入说明（"红 = 已写且失败"）。

3. **`extensions/tdd-e2e/schema/templates/evidence.md`**：五节模板（`## 台账回填` / `## e2e 摘要` / `## 失败清单` / `## 制品清单` / `## 豁免标记`），每节带 HTML 注释指引；文件头注释含"仅当实现完成后创建"。

4. **`extensions/tdd-e2e/schema/templates/{proposal,spec,design,tasks}.md`**：`cp` 自 `schemas/spec-driven/templates/`，`cmp` 验证逐字节一致（parity 测试亦钉住）。

5. **`test/extensions/tdd-e2e-schema.test.ts`**：brief 中的测试代码照抄（含 `loadSchema` 单参数签名、`__dirname` 经 Vite CJS interop 可用——与仓库既有测试一致）。

## TDD Evidence

**RED (Step 2)** — Command: `corepack pnpm exec vitest run test/extensions/tdd-e2e-schema.test.ts`
```
 FAIL  test/extensions/tdd-e2e-schema.test.ts > tdd-driven schema > parses with exact requires edges
Error: ENOENT: no such file or directory, open '.../extensions/tdd-e2e/schema/schema.yaml'
 FAIL  test/extensions/tdd-e2e-schema.test.ts > tdd-driven schema > evidence instruction carries the no-early-creation clause
Error: ENOENT: no such file or directory, open '.../extensions/tdd-e2e/schema/schema.yaml'
 FAIL  test/extensions/tdd-e2e-schema.test.ts > tdd-driven schema > fork parity: unchanged instructions byte-identical to spec-driven
Error: ENOENT: no such file or directory, open '.../extensions/tdd-e2e/schema/templates/proposal.md'

 Test Files  1 failed (1)
      Tests  3 failed (3)
```
Why expected: 实现文件尚不存在，schema.yaml / templates 均为 ENOENT——测试先于实现（TDD 红）。

**GREEN (Step 4)** — Command: `corepack pnpm exec vitest run test/extensions/tdd-e2e-schema.test.ts`
```
 RUN  v5.1.0 /home/turbineyan/.local/share/opencode/worktree/adc547/tdd-e2e-extension

 Test Files  1 passed (1)
      Tests  3 passed (3)
   Duration  345ms
```

## Test Results

- `corepack pnpm exec vitest run test/extensions/tdd-e2e-schema.test.ts` → 3/3 PASS（提交前全量跑过 3 次：实现后、措辞修正后、最终）
- 邻域回归：`test/extensions/`（4 文件）+ `test/core/artifact-graph/schema.test.ts` → 37/37 PASS（新文件不干扰既有解析/校验）
- `openspec schema validate tdd-e2e --json`（fixture 项目内）→ `valid: true, issues: []`（parseSchema 全部校验：去重/requires 引用/apply 引用/无环）
- `corepack pnpm exec eslint src/` → 0 errors（schema 纯 YAML + 测试文件不在 eslint scope，符合仓库惯例）

## Files Changed

- `extensions/tdd-e2e/schema/schema.yaml`（新增）
- `extensions/tdd-e2e/schema/templates/tests.md`（新增）
- `extensions/tdd-e2e/schema/templates/evidence.md`（新增）
- `extensions/tdd-e2e/schema/templates/{proposal,spec,design,tasks}.md`（新增，字节级复制）
- `test/extensions/tdd-e2e-schema.test.ts`（新增）

Commits:
- `80ccfdc` feat(ext): tdd-driven schema with tests/evidence artifacts
- `50d38e6` fix(ext): tests 工件 superpowers 组合条款措辞对齐 brief 原文

## Self-Review Findings

1. **初稿笔误**：evidence 工件误写了两个 `requires` 键（inline + block），写入后立即删除 inline 那份，YAML 重解析确认单键。
2. **措辞对齐**：tests 工件 superpowers 组合条款初稿语义对但措辞与 brief 原文（"内联为锚，冲突以内联为准"）不同；已改为原文措辞并单独提交（第二个 commit）。逐项核对 brief Step 3 全部关键词后全部命中。
3. **design instruction 一处意外换行**（"or the task breakdown" 换行与原文不一致）：diff 发现后修正为 spec-driven 原文的换行位置。
4. **proposal instruction 末句**：把 "specs, design, and tasks" 扩为 "specs, tests, design, and tasks" 以反映新 DAG——这是 DAG 变化的自然结果，非"顺手改进"（parity 测试只钉模板文件，instruction 允许且应当反映 tests 工件存在）。

## Completeness Checklist (Step 3 逐项)

- [x] tests 工件：位于 specs 之后；requires `[specs]`；instruction 含场景→用例映射 / 结构化表格 / 红绿台账三态语义 / 一场景一条目多用例 / superpowers 组合条款（"内联为锚，冲突以内联为准"）
- [x] evidence 工件：requires `[tasks]`；首段权威条款（"仅当实现完成后创建……本 instruction 优先——推迟"）；正文五项（台账回填/摘要/失败清单/制品清单/豁免标记）
- [x] tasks instruction 追加"先写失败测试（红-绿-重构）"条款
- [x] apply：requires `[tasks, tests]`；收尾序列 + "收尾序列完成前不得进入归档叙事" + ARCHIVE_HANDOFF 混合信号条款
- [x] 工件链 DAG 精确文案（`proposal→specs→tests、proposal→design、（specs,design,tests）→tasks→evidence`）
- [x] templates/tests.md：标题 + 使用说明 + 指定六列表格 + 三态语义说明
- [x] templates/evidence.md：五节
- [x] templates/{proposal,spec,design,tasks}.md：逐字节复制（`cmp` + parity 测试双确认）

## Concerns

- `evidence` 工件在 YAML 里用 inline `requires: [tasks]`（与 experience-loop 的 retro 一致），其余用 block 列表——风格混合但语义相同，测试钉住值。
- 本任务仅交付 schema/模板/测试；`openspec schema validate` 的正式接线（安装/打包）属后续任务（Task 计划中的 install/打包步骤），本任务不越界。

---

## Fix Report (Review Finding, 2026-11-26)

**Finding (Important, verbatim):** `extensions/tdd-e2e/schema/schema.yaml:189-191`——superpowers 组合条款只写了"技能作为外部锚，内联为锚，冲突以内联为准——即以本 instruction 为准"，缺绑定约束的"技能可加严补充不可放松"要素；"技能作为外部锚"与"内联为锚"并列造成双锚歧义。

**What Changed（仅此一处，单 hunk diff）：**

`extensions/tdd-e2e/schema/schema.yaml` 中 tests 工件 instruction 的 superpowers 组合条款段：

```diff
       superpowers 组合条款：本工件可与 superpowers 的测试驱动技能组合使用。
-      测试代码先于实现编写（红-绿-重构）；技能作为外部锚，
-      内联为锚，冲突以内联为准——即以本 instruction 为准。
+      测试代码先于实现编写（红-绿-重构）；内联协议（本 instruction）为唯一
+      规范锚与底线；技能可作加严性补充，不可放松内联要求；
+      内联为锚，冲突以内联为准。
```

三要素齐全且内联为唯一锚：
1. 内联协议（本 instruction）为唯一规范锚与底线（消除"技能作为外部锚"双锚歧义，删除该表述）
2. 技能可作加严性补充，不可放松内联要求（新增的绑定约束要素）
3. 内联为锚，冲突以内联为准（保留 brief 原文短语，逐字命中）

未动其他任何内容（diff 仅此一个 hunk，+3/-2 行）。

**Verification:**

- 覆盖测试文件：`test/extensions/tdd-e2e-schema.test.ts`
- Command: `corepack pnpm exec vitest run test/extensions/tdd-e2e-schema.test.ts`
- Output:
```
 RUN  v5.1.0 /home/turbineyan/.local/share/opencode/worktree/adc547/tdd-e2e-extension

 Test Files  1 passed (1)
      Tests  3 passed (3)
   Duration  355ms
```
- 邻域回归：`corepack pnpm exec vitest run test/extensions/` → 4 文件 37/37 PASS
- 语义自检（node 脚本断言 instruction 含三个要素、无"技能作为外部锚"残留）：全部 true

**Commit:** `f74d111` fix(ext): tests 工件 superpowers 组合条款三要素齐全、内联为唯一锚

