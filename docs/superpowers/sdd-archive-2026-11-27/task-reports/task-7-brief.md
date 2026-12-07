### Task 7: `install.mjs`、README 与文档

**Files:**
- Create: `extensions/tdd-e2e/scripts/install.mjs`、`extensions/tdd-e2e/README.md`
- Create: `docs-lab/customize/tdd-e2e.md`（或并入现有 customize 结构，以仓库文档组织为准）
- Modify: `docs-lab/reference/glossary.md`（evidence/deliverables 词条）
- Test: `test/extensions/tdd-e2e-install.test.ts`

**Interfaces:**
- Consumes: Task 1 的 schema 目录、Task 3-6 的脚本
- Produces: `node install.mjs --project <root>` → 复制 `schema/` → `openspec/schemas/tdd-driven/`、`scripts/` → `openspec/tdd-e2e/`、打印 config.yaml 建议片段（`operations.*.guidance` 带 `guidance:` 层与"（仅 tdd-driven change 适用）"限定语）；不自动改 config

- [ ] **Step 1: 写失败测试**：安装到临时项目 → 断言落位文件齐、片段含 `guidance:` 与限定语、二次运行幂等、源目录缺失时报错明确。

- [ ] **Step 2: 跑测试确认失败** → FAIL

- [ ] **Step 3: 实现 install.mjs + README（安装/命令发现与信任模型/判定表/生命周期四事件/EXEMPT 协议/skip 协议/CI 样例单入口 `--gate`/已知边界 L1-L3/术语表/skill id 验证方法）+ docs-lab 页 + glossary 词条。**

- [ ] **Step 4: 跑测试确认通过** → PASS

- [ ] **Step 5: 提交** `git commit -m "feat(ext): installer, README, and docs for tdd-e2e"`

---

