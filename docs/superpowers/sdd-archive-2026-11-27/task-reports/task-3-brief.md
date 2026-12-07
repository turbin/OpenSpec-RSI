### Task 3: 配置发现与 `e2e-gate.mjs` 运行协议

**Files:**
- Create: `extensions/tdd-e2e/scripts/lib/config.mjs`
- Create: `extensions/tdd-e2e/scripts/e2e-gate.mjs`
- Test: `test/extensions/tdd-e2e-gate.test.ts`

**Interfaces:**
- Consumes: Task 2 的 `computeInputKeyV1`
- Produces:
  - `loadProjectConfig(projectRoot)` → `{ command, enforce, allowlist, include, collect, produces, skipApproved }`（缺省全 null/false；读 `tdd-e2e.config.json`）
  - `discoverCommand({ projectRoot, changeMetadata })` → `{ command: string|null, source: 'config'|'package-json'|'change-metadata'|null }`（只读**项目级受信源**；change 级 x- 键仅返回提示并标 `source:'change-metadata'`）
  - `parseChangeMetadata(changeDir)` → `{ values: Record<string,string|boolean>, typos: string[] }`（扁平点号键 + 近似键诊断）
  - gate CLI：`node e2e-gate.mjs --change <name> [--project <root>] [--finalize] [--rerun] [--authority ci|local|pre-commit] [--json]`；退出码 = 测试退出码（超时=124 红）

- [ ] **Step 1: 写失败测试**（用 `node -e` 当假 e2e 命令，临时目录当项目）

```ts
// test/extensions/tdd-e2e-gate.test.ts（节选核心用例，全量按此风格补齐）
it('fail-closed: 命令链全空且无豁免 → exit 1 且 JSON 报 no-command', async () => {
  // 临时项目无 tdd-e2e.config.json、无 package.json test:e2e、change 无 x-tdd-e2e.command
  const r = await runGate(['--change', 'c1', '--project', proj, '--json']);
  expect(r.code).toBe(1);
  expect(JSON.parse(r.stdout).error).toBe('no-command');
});
it('timeout = red (exit 124)', async () => {
  // config command: "node -e 'setTimeout(()=>{},60000)'"，gate --timeout 1000
  const r = await runGate(['--change', 'c1', '--project', proj, '--timeout', '1000']);
  expect(r.code).toBe(124);
});
it('authority 仅记录：改 --authority 不改变同一次运行的判定 (gpt P2-2)', async () => {
  const a = await runGate(['--change', 'c1', '--project', proj, '--authority', 'local']);
  const b = await runGate(['--change', 'c1', '--project', proj, '--authority', 'ci']);
  expect(a.code).toBe(b.code); // 都 exit 0（绿命令）
  expect(JSON.parse(b.stdout).authority).toBe('ci'); // 仅记录字段不同
});
it('command 优先级：config > package.json test:e2e > change 级 x- 键（仅提示）', async () => { /* 三级分别断言 source 字段 */ });
it('produces 声明但缺应交制品 → 失败', async () => { /* config produces: ["dist/app.js"]，命令不产 → exit 1 */ });
```

- [ ] **Step 2: 跑测试确认失败** → `corepack pnpm exec vitest run test/extensions/tdd-e2e-gate.test.ts` FAIL

- [ ] **Step 3: 实现 `config.mjs` 与 `e2e-gate.mjs`**
  - 运行协议顺序（设计 §6.3）：发现命令（空→`no-command` fail-closed）→ 前指纹 `computeInputKeyV1` → `child_process.spawn`（shell 命令、超时 kill 进程组→124）→ 后指纹（不一致→`stale-inputs` 作废）→ 写 `evidence/.staging/<run-id>/e2e-result.json`（字段：runId、exitCode、summary、前后 hash、authority（仅记录）、commandSource、timestamp、timeoutMs）→ 绿则按 `collect` 生成制品清单（文件名+sha256+大小）→ `--json` 输出。
  - `--rerun` 与默认同协议（authority 默认按 `env.CI` 判 ci/local，可 `--authority` 覆盖）。
  - `--finalize` 属 Task 4，本任务留 CLI 分支占位（`--finalize` 报 `not-implemented`），避免跨任务。

- [ ] **Step 4: 跑测试确认通过** → PASS

- [ ] **Step 5: 提交** `git commit -m "feat(ext): e2e-gate run protocol with fail-closed command discovery"`

---

