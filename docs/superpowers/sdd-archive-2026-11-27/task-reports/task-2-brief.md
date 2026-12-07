### Task 2: 指纹库 `lib/fingerprint.mjs`

**Files:**
- Create: `extensions/tdd-e2e/scripts/lib/fingerprint.mjs`
- Test: `test/extensions/tdd-e2e-fingerprint.test.ts`

**Interfaces:**
- Consumes: node 内置 `child_process`（`git ls-files`）、`crypto`、`fs`
- Produces（后续 Task 3/4/5 依赖，签名固定）：
  - `computeInputKeyV1({ projectRoot, planningRoot, include = [] })` → `Promise<{ version: 1, hash: string, fileCount: number, warnings: string[] }>`
  - `normalizeEol(buf: Buffer, filePath: string): Buffer`（文本 CRLF→LF；字节敏感/二进制原样）
  - 常量 `EXCLUDED_GENERATED = ['evidence/', 'deliverables/', '.staging/']`（change 内精确生成路径）与 `EXCLUDED_PLANNING = ['openspec/changes/', 'openspec/specs/', 'openspec/experience/']`

- [ ] **Step 1: 写失败测试**

```ts
// test/extensions/tdd-e2e-fingerprint.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { computeInputKeyV1 } from '../../extensions/tdd-e2e/scripts/lib/fingerprint.mjs';

let root: string;
function git(args: string) { execSync(`git ${args}`, { cwd: root }); }

beforeAll(() => {
  root = path.join('/tmp', `fp-test-${Date.now()}`);
  mkdirSync(path.join(root, 'src'), { recursive: true });
  mkdirSync(path.join(root, 'openspec/changes/c1/evidence'), { recursive: true });
  writeFileSync(path.join(root, 'src/a.ts'), 'export const a = 1;\n');
  writeFileSync(path.join(root, 'openspec/changes/c1/tasks.md'), '- [x] 1.1\n');
  writeFileSync(path.join(root, 'openspec/changes/c1/evidence/old.json'), '{"stale":true}');
  git('init -q'); git('add -A'); git('-c user.email=t@t -c user.name=t commit -qm init');
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

it('stable across CRLF rewrite of tracked text file (EOL 归一化)', async () => {
  const before = await computeInputKeyV1({ projectRoot: root, planningRoot: root });
  writeFileSync(path.join(root, 'src/a.ts'), 'export const a = 1;\r\n');
  const after = await computeInputKeyV1({ projectRoot: root, planningRoot: root });
  expect(after.hash).toBe(before.hash);
});
it('excludes generated evidence/ and planning dirs (写证据不弄脏指纹)', async () => {
  const before = await computeInputKeyV1({ projectRoot: root, planningRoot: root });
  writeFileSync(path.join(root, 'openspec/changes/c1/evidence/new.json'), 'x');
  writeFileSync(path.join(root, 'openspec/changes/c1/tasks.md'), '- [x] 1.1\n- [x] 1.2\n');
  const after = await computeInputKeyV1({ projectRoot: root, planningRoot: root });
  expect(after.hash).toBe(before.hash);
});
it('detects uncommitted src change (glm P0-1)', async () => {
  const before = await computeInputKeyV1({ projectRoot: root, planningRoot: root });
  writeFileSync(path.join(root, 'src/a.ts'), 'export const a = 2;\n');
  const after = await computeInputKeyV1({ projectRoot: root, planningRoot: root });
  expect(after.hash).not.toBe(before.hash);
});
it('includes openspec/tdd-e2e (runner 自身入指纹)', async () => {
  mkdirSync(path.join(root, 'openspec/tdd-e2e'), { recursive: true });
  const before = await computeInputKeyV1({ projectRoot: root, planningRoot: root });
  writeFileSync(path.join(root, 'openspec/tdd-e2e/e2e-lint.mjs'), '// v1');
  const after = await computeInputKeyV1({ projectRoot: root, planningRoot: root });
  expect(after.hash).not.toBe(before.hash);
});
```

- [ ] **Step 2: 跑测试确认失败**
  Run: `corepack pnpm exec vitest run test/extensions/tdd-e2e-fingerprint.test.ts` → FAIL（模块不存在）

- [ ] **Step 3: 实现**
  ESM 零依赖。遍历 `git ls-files -z`（tracked）∪ `include`（显式未跟踪，存在才计）；按 `EXCLUDED_GENERATED`（相对 change 目录的精确路径）与 `EXCLUDED_PLANNING` 前缀排除；symlink（`lstat` isSymbolicLink）默认 `warnings.push` 并**拒绝**（不计入 hash，lint 层会告警）；每文件 `normalizeEol` 后 sha256；tree-hash = sha256(sorted `relPath\0fileHash` 拼接)；返回 `{version:1, hash, fileCount, warnings}`。文本判定：首 8KB 无 NUL 且扩展名不在二进制清单（.png/.jpg/.zip/.woff/.pdf 等）。

- [ ] **Step 4: 跑测试确认通过** → `corepack pnpm exec vitest run test/extensions/tdd-e2e-fingerprint.test.ts` PASS

- [ ] **Step 5: 提交** `git add extensions/tdd-e2e/scripts/lib/fingerprint.mjs test/extensions/tdd-e2e-fingerprint.test.ts && git commit -m "feat(ext): input key v1 fingerprint with EOL normalization"`

---

