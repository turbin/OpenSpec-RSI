### Task 4: `--finalize` 幂等收尾与 bundle 发布

**Files:**
- Create: `extensions/tdd-e2e/scripts/lib/bundle.mjs`
- Modify: `extensions/tdd-e2e/scripts/e2e-gate.mjs`（接入 `--finalize`）
- Test: `test/extensions/tdd-e2e-gate.test.ts`（追加 `--finalize` 组）

**Interfaces:**
- Consumes: Task 3 的 gate 运行协议、Task 2 的 `computeInputKeyV1`
- Produces（Task 5/6 依赖）:
  - `createRunId()` → `string`（时间戳+随机）
  - `stageDir(projectRoot, runId)` → `evidence/.staging/<runId>/`
  - `publishBundle({ stagingDir, bundleDir })` → 原子 rename 落地 `evidence/runs/<runId>/`
  - `verifyBundle(bundleDir, inputKeyHash)` → `{ complete, success, manifestOk, reusable }`（复用条件：同键＋完整＋成功＋清单校验通过）
  - `acquireRunLock(changeDir)` / `releaseRunLock(changeDir)`（fs lock 文件，EEXIST 即忙）

- [ ] **Step 1: 写失败测试**（幂等四用例 + 恢复三用例）

```ts
it('同键重复 finalize 复用既有 bundle，不产生新 run', async () => {
  const r1 = await runGate(['--change','c1','--project',proj,'--finalize','--json']);
  const r2 = await runGate(['--change','c1','--project',proj,'--finalize','--json']);
  expect(JSON.parse(r1.stdout).runId).toBe(JSON.parse(r2.stdout).runId);
});
it('输入变化后重跑 → 新 run（键变）', async () => { /* 改 src 后 finalize，runId 变 */ });
it('同键损坏 bundle 不复用 → 重建', async () => { /* 删 bundle 内 e2e-result.json 后 finalize，reusable=false 路径 */ });
it('红灯 bundle 不复用（exit≠0）', async () => { /* 命令 exit 1，finalize 后 reusable=false */ });
it('发布前中断不留半态：staging 残留被清理，再次 finalize 成功', async () => { /* 预置脏 staging 目录 */ });
it('仅元数据变化（键含元数据）→ 新 run', async () => { /* 改 .openspec.yaml 元数据字段 */ });
it('绿检查后移动 bundle 任一文件 → 旧检查不可放行（与 Task 5 联动断言键失配）', async () => { /* 留 Task 5 断言侧，本处断言键含 bundle 路径外输入 */ });
```

- [ ] **Step 2: 跑测试确认失败** → FAIL

- [ ] **Step 3: 实现**
  `bundle.mjs` 按签名实现；`--finalize` 流程 = 运行协议 → staging → `verifyBundle` 复用判定（reusable 则直接返回既有 runId，不重跑不重发）→ `publishBundle`（rename，跨设备回退 copy+unlink，失败清理）→ 生成 `evidence.md` 人读投影（引用 runId，五节从模板填充）→ run lock 全程持锁、finally 释放。

- [ ] **Step 4: 跑测试确认通过** → PASS

- [ ] **Step 5: 提交** `git commit -m "feat(ext): finalize idempotency with bundle reuse conditions"`

---

