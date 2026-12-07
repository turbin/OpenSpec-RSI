### Task 8: 本仓 dogfood 接线与全量验证

**Files:**
- Modify: `package.json`（加 `"test:e2e": "vitest run test/cli-e2e"`）
- Modify: `.github/workflows/ci.yml`（新增 tdd-e2e 门禁步骤：install → `openspec/tdd-e2e/e2e-lint.mjs --gate`；入 required checks 聚合；docs-only 路径过滤——只免重跑不免判定）
- Test: 无新测试文件；验证 = 全量测试 + CI 本地等价命令

**Interfaces:**
- Consumes: Task 1-7 全部产物

- [ ] **Step 1: 加 `test:e2e` script 并跑通** `corepack pnpm test:e2e` → PASS（基线：test/cli-e2e 全绿）

- [ ] **Step 2: CI 接线**：ci.yml 按设计 §7 接 `--gate` 单入口（步骤顺序：checkout → setup → `node extensions/tdd-e2e/scripts/install.mjs --project .` → `node openspec/tdd-e2e/e2e-lint.mjs --gate --json`），docs-only 过滤只影响重跑层。

- [ ] **Step 3: 试点 change 冒烟**：`corepack pnpm exec openspec new change pilot-tdd --schema tdd-driven`（或等价 CLI 调用）走一遍 propose→tests→tasks→apply（假命令）→ `--finalize` → `--archive-gate --execute`，记录输出。

- [ ] **Step 4: 全量验证**
  Run: `corepack pnpm exec vitest run` → 0 failures（全仓库回归）
  Run: `corepack pnpm exec vitest run test/extensions/` → 0 failures
  Run: `corepack pnpm exec tsc --noEmit -p tsconfig.json`（若仓库有类型检查脚本，以其为准）

- [ ] **Step 5: 提交** `git commit -m "feat: dogfood tdd-e2e gate in CI with test:e2e script"`

---

## 执行交接

计划已存 `docs/superpowers/plans/2026-11-26-tdd-e2e-extension.md`。执行方法待定（subagent-driven / native），见会话内选择。
