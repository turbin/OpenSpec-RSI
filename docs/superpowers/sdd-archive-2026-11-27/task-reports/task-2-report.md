# Task 2 Report: 指纹库 `lib/fingerprint.mjs`

**Status: DONE** — 裁定后测试 4 已修正，4/4 PASS，已提交。

## 裁定落地（2026-11-26 追加）

- **裁定**：采用选项 (a) —— 修改测试 4，先提交 runner 文件使其 tracked 再断言 hash 变化。依据设计 §6.3"未跟踪输入须显式声明，否则不受测"；原测试 4 写未跟踪文件期望 hash 变化与设计矛盾（计划缺陷，非实现问题）。测试 4 真实意图 = "runner 路径不在排除清单"，tracked 文件同样钉得住。
- **改动**：仅 `test/extensions/tdd-e2e-fingerprint.test.ts` 测试 4 —— 写入 `openspec/tdd-e2e/e2e-lint.mjs` 后 `git add -A` + commit（tracked），再取 `before`，改写内容为 `// v2`，断言 hash 变化。git helper 签名未变（沿用 `git(args: string)`）。
- **实现**：`extensions/tdd-e2e/scripts/lib/fingerprint.mjs` 零改动。
- **复跑**：`corepack pnpm exec vitest run test/extensions/tdd-e2e-fingerprint.test.ts` → **4 passed (4)**。

---

以下为原 NEEDS_CONTEXT 报告（保留供审计）：

**Status: NEEDS_CONTEXT**（已由裁定解除）— 实现完成并通过 brief 算法全项 + 控制器裁定 2/3/4 的独立验证，但 brief 自带测试 4 与控制器裁定 4 **硬冲突**，无法同时满足。等待裁定后再提交。

## What I implemented

- `extensions/tdd-e2e/scripts/lib/fingerprint.mjs`（新建，零依赖 ESM）
  - 导出（与 brief Interfaces 逐字一致）：`computeInputKeyV1({ projectRoot, planningRoot, include = [] })` → `Promise<{version:1, hash, fileCount, warnings}>`、`normalizeEol(buf, filePath)`、`EXCLUDED_GENERATED = ['evidence/', 'deliverables/', '.staging/']`、`EXCLUDED_PLANNING = ['openspec/changes/', 'openspec/specs/', 'openspec/experience/']`
  - 基集：`git ls-files -z`（cwd=projectRoot，已实证输出为 cwd 相对路径）∪ `include`（显式未跟踪；不存在 → `include-missing:` warning 不抛错）
  - 排除：`EXCLUDED_PLANNING` 前缀 + `openspec/changes/<change>/` 下相对 change 目录的 `EXCLUDED_GENERATED` 精确路径（对所有 change 生效，非仅 c1）；排除规则对 projectRoot 视图与 planningRoot 视图**分别生效**（裁定 1、4）
  - symlink（tracked 或 include 命中）→ 抛 `Error('symlink-not-supported: <path>')`（裁定 2，fail-closed，覆盖 brief Step 3 原 "warnings.push" 措辞）
  - 每文件 `normalizeEol` 后 sha256；文本判定 = 扩展名不在二进制清单（png/jpg/zip/woff/pdf 等 45 项）且首 8KB 无 NUL；CRLF→LF 用 latin1 逐字节往返（除折叠外字节不变），lone `\r` 不动
  - tree-hash = sha256(sorted `relPath\0fileHash` 拼接)，排序按码元序（locale 无关，跨平台稳定）
  - 返回 `{version:1, hash, fileCount, warnings}`；工作树内容直读（覆盖未提交改动，glm P0-1）
- `test/extensions/tdd-e2e-fingerprint.test.ts`（新建，brief Step 1 测试**逐字原文**）

## Test results

- 命令：`corepack pnpm exec vitest run test/extensions/tdd-e2e-fingerprint.test.ts`
- 结果：**3 passed / 1 failed** — 失败项为 brief 自带测试 4 `includes openspec/tdd-e2e`（见下方冲突）
- 另行独立验证（`/tmp/opencode/fp-sanity.mjs`，13/13 OK）：常量逐字、normalizeEol 文本/二进制/NUL 嗅探/8KB 边界/lone-CR、store 双根排除（planningRoot≠projectRoot，fileCount=2 精确）、missing include 只 warning、tracked symlink 抛错、include symlink 抛错、返回结构

## TDD Evidence

**RED**（Step 2，模块不存在，符合预期）：
```
$ corepack pnpm exec vitest run test/extensions/tdd-e2e-fingerprint.test.ts
FAIL test/extensions/tdd-e2e-fingerprint.test.ts
Error: Cannot find module '../../extensions/tdd-e2e/scripts/lib/fingerprint.mjs'
 Test Files  1 failed (1) / Tests  no tests
```

**GREEN**（Step 4）：**未达成** — 实现后 3/4 通过，测试 4 失败：
```
$ corepack pnpm exec vitest run test/extensions/tdd-e2e-fingerprint.test.ts
× includes openspec/tdd-e2e (runner 自身入指纹)
AssertionError: expected '357d20043a167a4b7605346fc8b292fa37c14…' not to be '357d20043a167a4b7605346fc8b292fa37c14…'
 Test Files  1 failed (1) / Tests  1 failed | 3 passed (4)
```
失败原因**不是实现缺陷**，而是需求冲突（下节）：测试 4 在 `before`/`after` 之间只写入了一个**未跟踪**文件 `openspec/tdd-e2e/e2e-lint.mjs`（从未 `git add`），而裁定 4 明确基集 = "projectRoot 的 git tracked ∪ include"，裁定 3 明确 include 是未跟踪文件进入基集的唯一通道（测试未传 include）。已实证 `git ls-files` 不列未跟踪文件 → 该写入不可能改变 hash → 断言必然失败。

## 需求冲突（NEEDS_CONTEXT 核心）

三方证据互相矛盾：
1. **brief Step 1 测试 4**（要求 verbatim、Step 4 要求 PASS）：未跟踪的 runner 文件写入必须改变 hash
2. **控制器裁定 4**：遍历基集 = git tracked ∪ include（+ 裁定 3：include = 未跟踪文件唯一入口）
3. **设计文档 §6.3/§9（两处，line 159/557）**："默认 = 全部 git 跟踪文件 ∪ 显式 include（**未跟踪输入须显式声明，否则不受测并告警**）" — 设计同样规定未跟踪不入指纹

即：测试 4 与裁定 3/4 及设计原文均冲突，无任何 Model-A 兼容读法可使其通过。

**选项**（请裁定，选定后我立即实施、复跑、提交）：
- **(a) 修改测试 4（推荐）**：先写入 runner 文件并 `git add`+commit，再修改其内容断言 hash 变化 — 设计语义、裁定 3/4 全部原样保留；测试仍守住其核心价值（guard：`openspec/tdd-e2e/` 不得被加进排除清单）。偏离点仅 "测试 verbatim"，需授权改计划测试。
- **(b) 特判遍历 `openspec/tdd-e2e/`**：测试原文不动；符合 Global Constraint 加粗句 "runner 自身必须入指纹"（runner 新装未提交时 Model A 存在 TCB 未入指纹的 freshness 缺口）；偏离裁定 4 的字面基集（需补一条 carve-out 裁定）。实现约 +10 行。
- **(c) 自动收录所有非 ignore 未跟踪文件**：测试原文不动；但直接违反设计两处括注与裁定 3 的存在意义（include 将冗余），且游离未跟踪文件会造成 hash 抖动 — **不推荐**。

## Files changed（均未提交，留在工作树供查验）

- `extensions/tdd-e2e/scripts/lib/fingerprint.mjs`（新建）
- `test/extensions/tdd-e2e-fingerprint.test.ts`（新建）

## Self-review findings

- Completeness：git ls-files 基集、双根排除、EOL 归一化、tree-hash 稳定排序、warnings、返回结构、symlink 拒绝、include 存在性语义 — 全部落实并经 sanity 13/13 验证；唯一缺口 = 测试 4（需求冲突，非实现缺陷）
- Quality：同内容不同行尾 → 同 hash（测试 1 过）；未提交改动 → 不同 hash（测试 3 过）；排除路径写入不脏 hash（测试 2 过）；store 双根精确计数验证过
- Discipline：只建 brief 要求的两个文件；零依赖、无配置面、无 CLI、无 YAGNI 扩张；sanity 脚本在 `/tmp/opencode/` 未入仓
- Testing：RED 证据齐全；GREEN 因需求冲突未达成，已如实记录而非绕过

## Concerns

- 测试 4 冲突未裁定前不提交（Step 5 依赖 Step 4 PASS）
- 裁定 2 与 brief Step 3 措辞不一致处（throw vs warnings.push+不计入）已按控制器裁定执行为 throw，已在实现注释中体现
