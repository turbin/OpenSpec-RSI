### Task 6: `--archive-gate --execute` 受管归档

**Files:**
- Modify: `extensions/tdd-e2e/scripts/e2e-lint.mjs`（加子命令）
- Test: `test/extensions/tdd-e2e-archive.test.ts`

**Interfaces:**
- Consumes: Task 5 判定、Task 4 bundle 校验
- Produces: `node e2e-lint.mjs --archive-gate --change <name> --execute [--project <root>]`；行为 = 复用 `--gate` 对单 change 判定 → 快照复验 → sync 完整性校验 → **执行移动**（目标预检/no-clobber/日期前缀 `YYYY-MM-DD-<name>`/复验-移动文件锁/失败回退）；退出码 0 = 归档完成

- [ ] **Step 1: 写失败测试**

```ts
it('判定绿 → 执行移动，目录落到 archive/YYYY-MM-DD-<name>', async () => { /* 断言 mv 结果与命名 */ });
it('目标已存在 → no-clobber 拒绝，源目录原样保留', async () => { /* 预置同名归档 */ });
it('移动失败（目标只读）→ 回退不留半态，源目录完整', async () => { /* chmod 目标父目录只读 */ });
it('sync 未完成（delta 未合入主 spec）→ 报错中止不移动', async () => { /* 构造未同步状态 */ });
it('判定红 → 不移动', async () => { /* exit 1 且目录未动 */ });
```

- [ ] **Step 2: 跑测试确认失败** → FAIL

- [ ] **Step 3: 实现** 按 Global Constraints 的 `--execute` 语义：先 `verifyBundle`+快照复验，再目标预检，持 run lock 执行 rename（同文件系统），失败回退（保留日期前缀语义对齐 `src/core/archive.ts` 先例：目标已有日期前缀不重复加），finally 释放锁。

- [ ] **Step 4: 跑测试确认通过** → PASS

- [ ] **Step 5: 提交** `git commit -m "feat(ext): managed archive gate with no-clobber move"`

---

