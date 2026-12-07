### Task 5: `e2e-lint.mjs --gate` 权威判定

**Files:**
- Create: `extensions/tdd-e2e/scripts/e2e-lint.mjs`
- Test: `test/extensions/tdd-e2e-lint.test.ts`

**Interfaces:**
- Consumes: Task 2/3/4 全部导出
- Produces: CLI `node e2e-lint.mjs --gate [--change <name>] [--project <root>] [--json]`；退出码 0 ∈ {PASS, EXEMPT, NOT_APPLICABLE}，1 = FAIL；stdout JSON：`{ aggregate, projectRun, changes: [{ name, status, reason }] }`（三态分离）

- [ ] **Step 1: 写失败测试**（判定表真值表 + P0 用例）

```ts
it('元数据无效/缺失且 enforce=tdd-driven-only → FAIL（schema 绕行防御）', async () => {
  const r = await runLint(['--gate','--change','c1','--project',proj,'--json']);
  expect(JSON.parse(r.stdout).aggregate).toBe('FAIL');
});
it('docs-only：diff⊂文档路径 → 项目级记 SKIP-EXEC（非 PASS），无在范围 change → NOT_APPLICABLE', async () => { /* 用 git diff 模拟文档-only 提交 */ });
it('code-only（无 change 目录变动）：必须重跑，重跑绿才 PASS', async () => { /* 断言 projectRun.status === 'PASS' 且真实执行过（调用计数） */ });
it('0-task change 同样受限（蕴含式）', async () => { /* 纯 bullet tasks.md 仍要求绿证据 */ });
it('EXEMPT 需受信授权记录：glob 不授权、快照变化授权失效', async () => { /* allowlist 命中但受审快照 hash 不符 → FAIL */ });
it('台账对账：未知场景引用 FAIL、场景重名 FAIL、映射缺失 FAIL', async () => { /* 三个子用例 */ });
it('快照绑定：finalize 后改 src → --gate 判 FAIL（stale-inputs）', async () => { /* 联动 Task 4 的"绿检查后改 bundle" */ });
it('聚合取最差项：一 change FAIL → aggregate FAIL', async () => { /* 双 change */ });
```

- [ ] **Step 2: 跑测试确认失败** → FAIL

- [ ] **Step 3: 实现**
  判定顺序按设计 §6.3 判定表：①有效 schema 解析（元数据无效=FAIL）→ ②受检集合（diff 涉及 change 决策：新增/迁移/删除/空集合）→ ③EXEMPT 授权校验（受信授权记录：身份+受审快照 hash+范围，glob 只筛）→ ④项目级重跑判定（docs-only SKIP-EXEC 免重跑但非 PASS；code-only 必跑）→ ⑤逐 change 快照绑定（重算输入键 v1 与 bundle 记录比对）→ ⑥台账对账（specs delta 的 requirement 下 h4 子标题为场景全集，台账表格行必须逐场景覆盖、拒未知/重名）→ ⑦发布契约（produces 齐全、清单校验）→ 聚合取最差项。全部分支输出三态之一，未执行永不记 PASS。

- [ ] **Step 4: 跑测试确认通过** → PASS

- [ ] **Step 5: 提交** `git commit -m "feat(ext): e2e-lint --gate authoritative judgment with decision table"`

---

