### Task 1: `tdd-driven` schema 与模板

**Files:**
- Create: `extensions/tdd-e2e/schema/schema.yaml`
- Create: `extensions/tdd-e2e/schema/templates/tests.md`、`extensions/tdd-e2e/schema/templates/evidence.md`
- Copy: `extensions/tdd-e2e/schema/templates/{proposal,spec,design,tasks}.md` ← `schemas/spec-driven/templates/`（未改动工件的模板随 fork 原样携带）
- Test: `test/extensions/tdd-e2e-schema.test.ts`

**Interfaces:**
- Consumes: `src/core/artifact-graph/schema.ts` 的 schema 解析器（`parseSchema`，既有导出，以测试内实际导入为准）
- Produces: `schema.yaml` 的工件 id 集 `{proposal, specs, tests, design, tasks, evidence}`；`apply.requires = [tasks, tests]`；`tests` 生成 `tests/**/*.md`（requires `[specs]`）；`evidence` 生成 `evidence.md`（requires `[tasks]`，含"勿提前创建"权威条款）

- [ ] **Step 1: 写失败测试**（schema 解析 + requires 边 + tracks + parity）

```ts
// test/extensions/tdd-e2e-schema.test.ts
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadSchema } from '../../src/core/artifact-graph/schema';

const SCHEMA_DIR = path.resolve(__dirname, '../../extensions/tdd-e2e/schema');
const SPEC_DRIVEN = path.resolve(__dirname, '../../schemas/spec-driven');

describe('tdd-driven schema', () => {
  it('parses with exact requires edges', () => {
    const schema = loadSchema(path.join(SCHEMA_DIR, 'schema.yaml'));
    const ids = schema.artifacts.map((a) => a.id);
    expect(ids).toEqual(['proposal', 'specs', 'tests', 'design', 'tasks', 'evidence']);
    const byId = Object.fromEntries(schema.artifacts.map((a) => [a.id, a]));
    expect(byId.specs.requires).toEqual(['proposal']);
    expect(byId.tests.requires).toEqual(['specs']);
    expect(byId.design.requires).toEqual(['proposal']);
    expect(byId.tasks.requires).toEqual(['specs', 'design', 'tests']);
    expect(byId.evidence.requires).toEqual(['tasks']);
    expect(schema.apply.requires).toEqual(['tasks', 'tests']);
    expect(schema.apply.tracks).toBe('tasks.md');
  });
  it('evidence instruction carries the no-early-creation clause', () => {
    const schema = loadSchema(path.join(SCHEMA_DIR, 'schema.yaml'));
    const evidence = schema.artifacts.find((a) => a.id === 'evidence')!;
    expect(evidence.instruction).toContain('仅当实现完成后创建');
    expect(evidence.instruction).toContain('本 instruction 优先');
  });
  it('fork parity: unchanged instructions byte-identical to spec-driven', () => {
    for (const f of ['proposal.md', 'spec.md', 'design.md', 'tasks.md']) {
      const forked = readFileSync(path.join(SCHEMA_DIR, 'templates', f), 'utf8');
      const base = readFileSync(path.join(SPEC_DRIVEN, 'templates', f), 'utf8');
      expect(forked).toBe(base);
    }
  });
});
```

- [ ] **Step 2: 跑测试确认失败**
  Run: `corepack pnpm exec vitest run test/extensions/tdd-e2e-schema.test.ts`
  Expected: FAIL（文件不存在/解析失败）

- [ ] **Step 3: 实现 schema**
  - `schema.yaml`：以 `schemas/spec-driven/schema.yaml` 全文为底，插入 `tests` 工件（位于 `specs` 之后，requires `[specs]`；instruction 含：场景→用例映射、结构化表格、红绿台账三态语义、"一场景一条目多用例"、superpowers 组合条款"内联为锚，冲突以内联为准"）与 `evidence` 工件（requires `[tasks]`；instruction 首段为 retro 式"仅当实现完成后创建……本 instruction 优先——推迟"权威条款，正文含台账回填/摘要/失败清单/制品清单/豁免标记）；`tasks` instruction 追加"先写失败测试（红-绿-重构）"条款；`apply` 改 `requires: [tasks, tests]` 并追加收尾序列与 ARCHIVE_HANDOFF 混合信号条款（"收尾序列完成前不得进入归档叙事"）；工件链文案用精确 DAG（`proposal→specs→tests、proposal→design、（specs,design,tests）→tasks→evidence`）。
  - `templates/tests.md`：标题 + 使用说明 + 表格列 `| 能力 | 需求 | 场景 | 用例 | 测试路径 | 状态 |`（状态 ∈ 计划/红/绿；"红 = 已写且失败"，无红不记绿）。
  - `templates/evidence.md`：五节模板（台账回填 / e2e 摘要 / 失败清单 / 制品清单 / 豁免标记）。
  - `templates/{proposal,spec,design,tasks}.md`：从 `schemas/spec-driven/templates/` 原样复制（parity 测试钉住）。

- [ ] **Step 4: 跑测试确认通过**
  Run: `corepack pnpm exec vitest run test/extensions/tdd-e2e-schema.test.ts`
  Expected: PASS

- [ ] **Step 5: 提交**
  `git add extensions/tdd-e2e/schema test/extensions/tdd-e2e-schema.test.ts && git commit -m "feat(ext): tdd-driven schema with tests/evidence artifacts"`

---

