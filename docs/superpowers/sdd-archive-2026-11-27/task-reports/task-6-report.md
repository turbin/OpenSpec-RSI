# Task 6 Report — `--archive-gate --execute` 受管归档

**Status: DONE**
**Commit: `ca99ac1` feat(ext): managed archive gate with no-clobber move**

## What I Implemented

只改 `extensions/tdd-e2e/scripts/e2e-lint.mjs`（新增 `--archive-gate --execute` 子命令）+ 新建
`test/extensions/tdd-e2e-archive.test.ts`。零新依赖（node 内置 + 既有 ./lib），ESM。

按契约三"已同步后移动"逐字落地四步（顺序：判定 → 快照复验 → sync 校验 → 移动）：

1. **① 完整判定（含重跑）**：把 `runLint` 的判定主体抽为 `judgeAll()`，`--gate` 与 `--archive-gate`
   共用同一判定路径（判定表 ①→⑦、项目级重跑、三态语义全部复用，`--gate` 输出逐字节不变，
   116 项回归可证）。判定红（目标 change FAIL **或** 项目级重跑 FAIL——"含重跑"的否决权）
   → `error:'judgment-red'` 拒绝，exit 1 不移动。
2. **② 快照复验**：`reverifySnapshot()` 重算组合键 v1（指纹 ⊕ change 规划面 ⊕ policyVersion）
   与判定时绑定的 `inputKeyHash` 比对 + `verifyBundle` 复验；EXEMPT 则复验受信授权仍有效
   （受审快照 == 当前规划面）；失配 → `error:'snapshot-recheck-failed'` 不移动。
   判定内部已 stash `p.inputKeyHash / p.boundBundle / p.auth / p.touched`（finishJudge/preJudge 各加数行）。
3. **③ sync 完整性校验**（只读，不动 src/）：`checkSyncCompleteness()` 用与核心
   `requirement-blocks.ts` 同语义的 delta 解析（ADDED/MODIFIED 头、REMOVED 头/bullet、
   RENAMED FROM:/TO: 配对），对比主 spec `openspec/specs/<capability>/spec.md` 的 requirement 头文本：
   ADDED/MODIFIED/RENAMED-TO 须已存在，REMOVED/RENAMED-FROM 须已消失；显式 `skip_specs` 跳过。
   部分完成/未完成 → `error:'sync-incomplete'`（点名未合入/未清需求），不移动。
4. **④ 移动阶段无半态**：
   - 目标预检 + no-clobber：`archive/<YYYY-MM-DD-<name>>` 已存在 → `error:'archive-target-exists'`；
     rename 期 ENOTEMPTY/EEXIST 同口径；
   - 日期前缀语义对齐 `src/core/archive.ts`：`/^\d{4}-\d{2}-\d{2}-/` 已带前缀不重复加，
     否则本地时区 `YYYY-MM-DD-` + 名；
   - 复验到移动间持 run lock（`acquireRunLock`/`releaseRunLock`，EEXIST 即忙 → `error:'run-locked'`），
     finally 释放（锁文件随移动落入目标，源/目标两路幂等释放）；
   - 失败回退对齐核心 rename 回退先例：rename→私有兄弟名 `.e2e-move-<hex>` → rename 落目标；
     第二步失败 rename 回退（源目录完整，测试逐文件清单断言），回退失败明示保留路径；
     归档记录残片在失败路径清理，无半态。

**EXEMPT 归档记录（裁定 1，选型：归档目录内 `evidence/archive-record.json`，测试钉住）**：
每次受管归档写入 `evidence/archive-record.json`（随 rename 原子落入归档目录）。EXEMPT 时记录必带
豁免标记（`exemption.exempt: true` + skipReason）与授权引用（`exemption.authorization` =
身份 + 受审快照 hash + scope + approver，取自受信授权记录全项）；PASS 时记录绑定
`snapshot: {inputKeyHash, bundle}` 可审计。

## Test Results

- `corepack pnpm exec vitest run test/extensions/tdd-e2e-archive.test.ts` → **9 passed (9)**
- `corepack pnpm exec vitest run test/extensions/`（提交前全量回归）→ **8 files, 116 passed (116)**

9 用例（brief 5 + 裁定补齐 3 + 日期前缀语义）：

1. 判定绿 → 执行移动，目录落到 `archive/YYYY-MM-DD-<name>`，归档记录随行（含 bundle 随行断言）
2. 日期前缀语义：change 名已带 `YYYY-MM-DD-` → 不重复加
3. 目标已存在 → no-clobber 拒绝，源目录原样保留（walk 逐文件清单比对）
4. 移动失败（目标父目录只读）→ 回退不留半态，源目录完整（含无 `.e2e-move-*` 残留断言）
5. sync 未完成 → `error:'sync-incomplete'` 不移动：(a) 完全未合入 (b) 部分完成（点名）(c) REMOVED 未清
   + 已清成功对照 (d) 显式 skip_specs 跳过校验（零场景 NOT_APPLICABLE 亦可归档）
6. 判定红 → 不移动：(a) 无绿证据 (b) 权威重跑红（旧 bundle 绿仍拒绝，钉"含重跑"否决权）
7. EXEMPT 归档继续，记录带豁免标记与授权引用（授权四项逐一断言）
8. 快照复验：判定后策略面被改写 → 重算组合键失配拒绝，不移动
9. 锁并发：run lock 持有 → `error:'run-locked'`，源目录原样（他人锁文件不动）

## TDD Evidence

**RED**（实现前）：

```
corepack pnpm exec vitest run test/extensions/tdd-e2e-archive.test.ts
→ Test Files  1 failed (1)
  Tests  9 failed (9)
```

失败形态如 `AssertionError: expected 2 to be 1`（期望 exit 1 的归档失败路径拿到 exit 2）——
CLI 尚不识别 `--archive-gate`（`unknown argument` → invalid-args exit 2），全部 9 条行为用例
（移动/命名/回退/sync/判定红/EXEMPT 记录/快照复验/锁）均无法满足，符合预期失败原因。

**GREEN**（实现后）：

```
corepack pnpm exec vitest run test/extensions/tdd-e2e-archive.test.ts
→ Test Files  1 passed (1)
  Tests  9 passed (9)

corepack pnpm exec vitest run test/extensions/
→ Test Files  8 passed (8)
  Tests  116 passed (116)
```

## Files Changed

- `extensions/tdd-e2e/scripts/e2e-lint.mjs`（+442/−25：parseArgs/--archive-gate、judgeAll 抽取、
  reverifySnapshot、checkSyncCompleteness/parseDeltaSections、buildArchiveRecord、moveChangeDir、runArchive）
- `test/extensions/tdd-e2e-archive.test.ts`（新建，9 用例）

未动：`src/**`、e2e-gate.mjs、lib/{bundle,config,fingerprint}.mjs、schema/**（约束遵守）。

## Self-Review Findings

- **Completeness** ✓ 判定→快照复验→sync 校验→移动顺序正确（runArchive 中逐步注释 ①②③④）；
  no-clobber（预检+rename 期双保险）/日期前缀/复验-移动持锁/失败回退四要素齐全。
- **Quality** ✓ 移动失败每条路径源目录完整：stage 前失败=未动；落目标失败=回退+记录清理
  （测试 walk 清单逐文件比对钉住）；回退失败=明示保留路径（记录随行可恢复），不留静默半态。
- **Discipline** ✓ 只建 brief 要求物；无新依赖；`--gate` 输出与行为不变（116 项回归为证）。
- **Testing** ✓ RED+GREEN 证据齐全；测试输出干净（纯 vitest 摘要，无杂音）。

## Concerns / 语义决策（请控制器复核）

1. **NOT_APPLICABLE 可归档**：放行条件 = 非 FAIL（PASS/EXEMPT/NOT_APPLICABLE）。
   skip_specs 零场景（"evidence bound, contract satisfied"）必须可归档，故取"非红放行"统一规则；
   out-of-scope（非执法范围）判定无受测快照，其快照复验为空过（已注释）。skip_specs 分支已测试钉住，
   out-of-scope 分支未单独钉。若裁定应拒绝 out-of-scope，加一条拒绝分支即可。
2. **"判定红"口径** = 目标 change FAIL 或项目级重跑 FAIL；同 diff 中兄弟 change 的 FAIL 不阻塞
   目标 change 的归档（"单 change 判定"读法）。重跑红否决已测试钉住（用例 6b）。
3. **快照复验测试的确定性构造**：判定与复验同进程，字面"判定后外部编辑"不可确定性注入；
   测试利用判定链中唯一的非对称输入（policyVersion 在判定的重跑**前**读取、复验时**新读**）：
   未跟踪策略文件被重跑命令改写 → 判定绑定仍绿、复验重算失配 → 拒绝。测试内有注释说明机制。
4. **sync 校验深度**：只读、requirement 头文本级（存在/消失），不校验正文/场景合并质量
   （agent 智能合并下正文可合理不同）；无 delta 节的旧式 specs 文件视为无可同步项（已注释边界）。
5. `--archive-gate` 强制要求 `--execute`（无 dry-run）与扁平 change 名（拒 `a/b`）；`--base/--schema/
   --timeout/--json` 作为复用判定路径的参数透传。
6. run lock 文件位于 change 目录内、随移动迁移；finally 对源/目标两路幂等释放（并发窗口为单次 rename）。
