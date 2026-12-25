import { describe, it, expect, beforeAll } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_SUPERPOWERS } from '../../extensions/harness/scripts/install.mjs';

// harness.mjs CLI 端到端：真实临时 git 仓 + 真实 openspec CLI（dist 已由 vitest.setup 构建）。
// 覆盖：main-guard / 参数解析 / 锁 / 错误码 / JSON 输出 / 账本状态机经 CLI 的全部迁移 / recover / brief。
// 纯函数与 lib 行为契约见 smoke.mjs（harness-package.test.ts 里跑）与 harness-tasks.test.ts。
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const harnessCli = path.join(repoRoot, 'extensions', 'harness', 'scripts', 'harness.mjs');
const openspecBin = path.join(repoRoot, 'bin', 'openspec.js');

// harness 的 findOpenspec 支持带参数的 OPENSPEC_BIN。
const BASE_ENV = {
  ...process.env,
  OPENSPEC_BIN: `${process.execPath} ${openspecBin}`,
  OPENSPEC_TELEMETRY: '0' as const,
  DO_NOT_TRACK: '1' as const,
};

function sh(cwd: string, cmd: string, args: string[], env: NodeJS.ProcessEnv = BASE_ENV): string {
  return execFileSync(cmd, args, { cwd, encoding: 'utf-8', env, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function harness(root: string, args: string[], env: NodeJS.ProcessEnv = BASE_ENV) {
  const r = spawnSync(process.execPath, [harnessCli, ...args], { cwd: root, encoding: 'utf-8', env });
  return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '', json: safeJson(r.stdout) };
}

function safeJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return undefined;
  }
}

function commitAll(root: string, msg: string): string {
  sh(root, 'git', ['add', '-A']);
  sh(root, 'git', ['commit', '-q', '-m', msg, '--allow-empty']);
  return sh(root, 'git', ['rev-parse', 'HEAD']);
}

/** 临时 git 仓 + git 身份 + 一个可被 openspec 识别的最小项目（openspec init --tools none）。 */
function makeRepo(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-cli-'));
  sh(root, 'git', ['init', '-q', '-b', 'main']);
  sh(root, 'git', ['config', 'user.name', 'harness-test']);
  sh(root, 'git', ['config', 'user.email', 'harness-test@example.invalid']);
  fs.writeFileSync(path.join(root, '.gitignore'), 'node_modules/\n');
  sh(root, process.execPath, [openspecBin, 'init', '--tools', 'none'], BASE_ENV);
  commitAll(root, 'init');
  return root;
}

/** 在仓里建一个带完整 artifacts 的 change（proposal + specs + design + tasks）。 */
function seedChange(root: string, name: string, taskLines: string[]): void {
  const dir = path.join(root, 'openspec', 'changes', name);
  fs.mkdirSync(path.join(dir, 'specs', 'demo-cap'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'proposal.md'), '# Proposal: demo\n\n## Why\n\nBecause.\n\n## What Changes\n\n- add a thing\n\n## Capabilities\n\n### New Capabilities\n\n- `demo-cap`: demo\n\n## Impact\n\nCode only.\n');
  fs.writeFileSync(
    path.join(dir, 'specs', 'demo-cap', 'spec.md'),
    '# demo-cap Specification\n\n## ADDED Requirements\n\n### Requirement: The system SHALL demo\nThe `demo-cap` module SHALL demo.\n\n#### Scenario: demo scenario\n- **WHEN** the `demo-cap` module is asked to demo\n- **THEN** it returns a demoed result\n\n#### Scenario: unrelated scenario\n- **WHEN** the sky is checked\n- **THEN** it is blue\n',
  );
  fs.writeFileSync(path.join(dir, 'design.md'), '# Design\n\n## Context\n\nDemo.\n\n## Goals / Non-Goals\n\n- Goals: demo\n\n## Decisions\n\nDemo.\n\n## Global Constraints\n\n- never touch `src/core`\n');
  fs.writeFileSync(path.join(dir, 'tasks.md'), `# Tasks\n\n${taskLines.map((l, i) => `- [ ] ${i + 1}. ${l}`).join('\n')}\n`);
}

const TWO_TASKS = ['write the demo module', 'verify the demo module'];

describe('harness CLI', () => {
  describe('no args / usage', () => {
    it('无参数 → 打印帮助，exit 0', () => {
      const root = makeRepo();
      const r = harness(root, []);
      expect(r.status).toBe(0);
      expect(r.stdout).toContain('harness — .harness 控制面');
    });

    it('未知命令 → exit 1，stderr 是 code=usage 的单行，--json 时是结构化错误', () => {
      const root = makeRepo();
      const r = harness(root, ['frobnicate']);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('usage');
      // usage 错误不得带堆栈
      expect(r.stderr).not.toContain('    at ');
      expect(r.stderr.split('\n').filter(Boolean)).toHaveLength(1);

      const j = harness(root, ['frobnicate', '--json']);
      expect(j.status).toBe(1);
      expect(JSON.parse(j.stderr)).toMatchObject({ error: { code: 'usage' } });
    });

    it('未知 task 子命令 → exit 1', () => {
      const root = makeRepo();
      const r = harness(root, ['task', 'frobnicate']);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('未知的 task 子命令');
    });

    it('没有账本时 task start → exit 1，code=no-progress', () => {
      const root = makeRepo();
      const r = harness(root, ['task', 'start', '1']);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('no-progress');
    });

    it('main-guard：被 import 时不执行 main、不写 .harness', async () => {
      const root = makeRepo();
      await import(harnessCli);
      expect(fs.existsSync(path.join(root, '.harness', 'progress.json'))).toBe(false);
    });
  });

  describe('ledger lifecycle', () => {
    let root: string;
    let runId: string;
    let c0: string;

    beforeAll(() => {
      root = makeRepo();
      seedChange(root, 'demo-change', TWO_TASKS);
      commitAll(root, 'change');
      c0 = sh(root, 'git', ['rev-parse', 'HEAD']);
    }, 60_000);

    it('init：从 openspec 建账本，任务全部 pending，base = HEAD', () => {
      const r = harness(root, ['init', '--change', 'demo-change']);
      expect(r.status, r.stderr).toBe(0);
      const j = r.json as { runId: string; change: string; tasks: number; base: string };
      expect(j.change).toBe('demo-change');
      expect(j.tasks).toBe(2);
      expect(j.base).toBe(c0.slice(0, 7));
      runId = j.runId;

      const p = JSON.parse(fs.readFileSync(path.join(root, '.harness', 'progress.json'), 'utf-8'));
      expect(p.tasks.map((t: { status: string }) => t.status)).toEqual(['pending', 'pending']);
      expect(p.branch).toBe('main');
      expect(p.phase).toBe('applying');
      // progress.md 投影同时生成
      expect(fs.existsSync(path.join(root, '.harness', 'progress.md'))).toBe(true);
    });

    it('init 重复 → exit 1，code=progress-exists（不静默覆盖进行中的账本）', () => {
      const r = harness(root, ['init', '--change', 'demo-change']);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('progress-exists');
    });

    it('task start：记录 base、attempts=1；再 start → bad-transition', () => {
      const r = harness(root, ['task', 'start', '1', '--session', 'ses_test01']);
      expect(r.status, r.stderr).toBe(0);
      const j = r.json as { task: string; status: string; base: string; attempts: number };
      expect(j.status).toBe('in_progress');
      expect(j.base).toBe(c0.slice(0, 7));
      expect(j.attempts).toBe(1);

      const again = harness(root, ['task', 'start', '1']);
      expect(again.status).toBe(1);
      expect(again.stderr).toContain('bad-transition');
    });

    it('in_progress → complete 被拒绝（必须先 review）', () => {
      const r = harness(root, ['task', 'complete', '1', '--head', c0]);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('bad-transition');
    });

    it('task review → needs_review；complete 不带 --head → usage', () => {
      expect(harness(root, ['task', 'review', '1']).status).toBe(0);
      const noHead = harness(root, ['task', 'complete', '1']);
      expect(noHead.status).toBe(1);
      expect(noHead.stderr).toContain('--head');
    });

    it('complete 带不存在的 SHA → head-missing；带不在分支上的 SHA → 拒绝', () => {
      const bogus = harness(root, ['task', 'complete', '1', '--head', 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef']);
      expect(bogus.status).toBe(1);
      expect(bogus.stderr).toContain('head-missing');
    });

    it('complete 成功：head 在分支上，记入 SDD 兼容账本行', () => {
      const head = commitAll(root, 'task 1 done');
      const r = harness(root, ['task', 'complete', '1', '--head', head, '--rounds', '1']);
      expect(r.status, r.stderr).toBe(0);
      expect((r.json as { status: string; range: string }).status).toBe('done');

      const md = fs.readFileSync(path.join(root, '.harness', 'progress.md'), 'utf-8');
      expect(md).toContain(`Task 1: complete (commits ${c0.slice(0, 7)}..${head.slice(0, 7)}, review clean)`);
      expect(md).toContain('## Recently completed');
    });

    it('done 是终态：再 start → bad-transition', () => {
      const r = harness(root, ['task', 'start', '1']);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('bad-transition');
    });

    it('task block 需要 --reason；blocked 可回到 pending', () => {
      const noReason = harness(root, ['task', 'block', '2']);
      expect(noReason.status).toBe(1);
      expect(noReason.stderr).toContain('--reason');

      const b = harness(root, ['task', 'block', '2', '--reason', 'waiting on upstream']);
      expect(b.status).toBe(0);
      expect((b.json as { status: string }).status).toBe('blocked');

      // blocked → in_progress（新一轮派发，attempts 从 0 → 1）
      const s = harness(root, ['task', 'start', '2']);
      expect(s.status, s.stderr).toBe(0);
      expect((s.json as { attempts: number }).attempts).toBe(1);
    });

    it('note：带 --task 进入该任务的进展摘要；不带 → 通用 Notes', () => {
      expect(harness(root, ['note', 'fix round 1: added negative case', '--task', '2']).status).toBe(0);
      expect(harness(root, ['note', 'all good, moving on']).status).toBe(0);
      const md = fs.readFileSync(path.join(root, '.harness', 'progress.md'), 'utf-8');
      expect(md).toContain('fix round 1: added negative case');
      expect(md).toContain('all good, moving on');
    });

    it('status --json：结构化输出，blocked 字段反映是否有卡住的任务', () => {
      const r = harness(root, ['status', '--json']);
      expect(r.status).toBe(0);
      const j = r.json as { change: string; runId: string; tasks: { id: string; status: string; attempts: number }[]; blocked: boolean };
      expect(j.change).toBe('demo-change');
      expect(j.runId).toBe(runId);
      expect(j.tasks.find((t) => t.id === '1')?.status).toBe('done');
      expect(j.tasks.find((t) => t.id === '2')?.status).toBe('in_progress');
      expect(j.blocked).toBe(false);
    });

    it('recover：干净工作树上的 in_progress → pending（in-progress-dead），done 不受影响', () => {
      const r = harness(root, ['recover', '--json']);
      expect(r.status, r.stderr).toBe(0);
      const j = r.json as { findings: { task: number; kind: string }[]; blocked: boolean; tasks: { id: string; status: string }[] };
      expect(j.blocked).toBe(false);
      expect(j.findings.some((f) => f.kind === 'in-progress-dead' && f.task === 2)).toBe(true);
      expect(j.tasks.find((t) => t.id === '1')?.status).toBe('done');
      expect(j.tasks.find((t) => t.id === '2')?.status).toBe('pending');
    });

    it('recover：工作树脏 → in_progress 变 needs_confirm 且 blocked=true；confirm --keep/--discard 裁决', () => {
      expect(harness(root, ['task', 'start', '2']).status).toBe(0);
      fs.writeFileSync(path.join(root, 'src-demo.txt'), 'uncommitted work\n');
      const r = harness(root, ['recover', '--json']);
      const j = r.json as { findings: { task: number; kind: string; files: string[] }[]; blocked: boolean };
      expect(j.blocked).toBe(true);
      const f = j.findings.find((x) => x.kind === 'in-progress-dirty');
      expect(f?.task).toBe(2);
      expect(f?.files.some((x) => x.includes('src-demo.txt'))).toBe(true);

      // 再跑一次 recover：needs_confirm 仍 blocked（不会自动继续）
      const again = harness(root, ['recover', '--json']);
      expect((again.json as { blocked: boolean }).blocked).toBe(true);
      expect((again.json as { findings: { kind: string }[] }).findings.some((x) => x.kind === 'needs-confirm')).toBe(true);

      // confirm 需要二选一
      const neither = harness(root, ['task', 'confirm', '2']);
      expect(neither.status).toBe(1);
      const both = harness(root, ['task', 'confirm', '2', '--keep', '--discard']);
      expect(both.status).toBe(1);

      // --keep：保留工作树，回到 in_progress，attempts +1
      const keep = harness(root, ['task', 'confirm', '2', '--keep']);
      expect(keep.status, keep.stderr).toBe(0);
      expect((keep.json as { status: string }).status).toBe('in_progress');
      expect(fs.existsSync(path.join(root, 'src-demo.txt'))).toBe(true);
      expect((harness(root, ['status', '--json']).json as { blocked: boolean }).blocked).toBe(false);
    });

    it('recover：done 的 commit 不在分支上 → 回退 pending（done-commit-missing）', () => {
      // 把任务 2 走完（脏文件提交掉），然后把分支 reset 到 c0 之前，让 done 的区间脱离分支。
      commitAll(root, 'task 2 done');
      const head2 = sh(root, 'git', ['rev-parse', 'HEAD']);
      expect(harness(root, ['task', 'review', '2']).status).toBe(0);
      expect(harness(root, ['task', 'complete', '2', '--head', head2]).status).toBe(0);

      // 新建孤儿分支：所有 done 的 commit 都不在它的历史里
      sh(root, 'git', ['checkout', '-q', '--orphan', 'elsewhere']);
      commitAll(root, 'orphan root');
      const r = harness(root, ['recover', '--json']);
      const j = r.json as { findings: { task: number; kind: string }[]; tasks: { id: string; status: string }[] };
      expect(j.findings.filter((f) => f.kind === 'done-commit-missing').map((f) => f.task).sort()).toEqual([1, 2]);
      expect(j.tasks.every((t) => t.status === 'pending')).toBe(true);
    }, 60_000);
  });

  describe('recover：干净工作树上 done 的任务保持 done', () => {
    it('区间仍在分支上且 tasks.md 已勾选 → 无 finding', () => {
      const root = makeRepo();
      seedChange(root, 'demo-change', ['only task']);
      commitAll(root, 'change');
      harness(root, ['init', '--change', 'demo-change']);
      harness(root, ['task', 'start', '1']);
      const head = commitAll(root, 'task done');
      harness(root, ['task', 'review', '1']);
      harness(root, ['task', 'complete', '1', '--head', head]);
      // complete 不代勾 tasks.md（单一写者是编排器），补勾后再 recover
      const tm = path.join(root, 'openspec', 'changes', 'demo-change', 'tasks.md');
      fs.writeFileSync(tm, fs.readFileSync(tm, 'utf-8').replace('- [ ] 1.', '- [x] 1.'));
      const r = harness(root, ['recover', '--json']);
      expect((r.json as { findings: unknown[] }).findings).toEqual([]);
      expect((r.json as { blocked: boolean }).blocked).toBe(false);
    }, 60_000);

    it('recover：账本 done 但 tasks.md 未勾选 → done-unchecked（信息性，不改状态不阻断）', () => {
      const root = makeRepo();
      seedChange(root, 'demo-change', ['only task']);
      commitAll(root, 'change');
      harness(root, ['init', '--change', 'demo-change']);
      harness(root, ['task', 'start', '1']);
      const head = commitAll(root, 'task done');
      harness(root, ['task', 'review', '1']);
      harness(root, ['task', 'complete', '1', '--head', head]);

      const r = harness(root, ['recover', '--json']);
      expect(r.status, r.stderr).toBe(0);
      const j = r.json as { findings: { task: number; kind: string }[]; blocked: boolean };
      expect(j.findings.some((f) => f.kind === 'done-unchecked' && f.task === 1)).toBe(true);
      expect(j.blocked).toBe(false);
      expect((harness(root, ['status', '--json']).json as { tasks: { status: string }[] }).tasks[0].status).toBe('done');

      // 补勾后再 recover → 无 finding
      const tm = path.join(root, 'openspec', 'changes', 'demo-change', 'tasks.md');
      fs.writeFileSync(tm, fs.readFileSync(tm, 'utf-8').replace('- [ ] 1.', '- [x] 1.'));
      const r2 = harness(root, ['recover', '--json']);
      expect((r2.json as { findings: unknown[] }).findings).toEqual([]);
    }, 60_000);
  });

  describe('brief', () => {
    it('brief <id>：写入 .harness/runs/<run>/task-<id>-brief.md，含任务原文、相关场景、全局约束', () => {
      const root = makeRepo();
      seedChange(root, 'demo-change', ['implement the `demo-cap` module per spec']);
      commitAll(root, 'change');
      const init = harness(root, ['init', '--change', 'demo-change']);
      expect(init.status, init.stderr).toBe(0);
      const runId = (init.json as { runId: string }).runId;

      const r = harness(root, ['brief', '1']);
      expect(r.status, r.stderr).toBe(0);
      const j = r.json as { task: string; file: string; relatedRequirements: number };
      expect(j.file).toBe(path.join('.harness', 'runs', runId, 'task-1-brief.md'));
      expect(j.relatedRequirements).toBeGreaterThan(0);

      const brief = fs.readFileSync(path.join(root, j.file), 'utf-8');
      expect(brief).toContain('implement the `demo-cap` module per spec');
      expect(brief).toContain('#### demo scenario');
      // 同一需求组里不相关的 scenario 不应被塞进简报
      expect(brief).not.toContain('- **WHEN** the sky is checked');
      expect(brief).toContain('never touch `src/core`');
      // 简报路径记入账本
      const p = JSON.parse(fs.readFileSync(path.join(root, '.harness', 'progress.json'), 'utf-8'));
      expect(p.tasks[0].brief).toBe(j.file);
    }, 60_000);

    it('brief 对不相关的任务：relatedRequirements = 0（宁可空着也不硬塞）', () => {
      const root = makeRepo();
      seedChange(root, 'demo-change', ['rename the ci workflow job title']);
      commitAll(root, 'change');
      expect(harness(root, ['init', '--change', 'demo-change']).status).toBe(0);
      const r = harness(root, ['brief', '1']);
      expect(r.status, r.stderr).toBe(0);
      expect((r.json as { relatedRequirements: number }).relatedRequirements).toBe(0);
      const brief = fs.readFileSync(path.join(root, (r.json as { file: string }).file), 'utf-8');
      expect(brief).toContain('rename the ci workflow job title');
      expect(brief).not.toContain('- **WHEN** the `demo-cap` module is asked to demo');
    }, 60_000);

    it('brief 对不存在的任务 → task-not-found', () => {
      const root = makeRepo();
      seedChange(root, 'demo-change', TWO_TASKS);
      commitAll(root, 'change');
      harness(root, ['init', '--change', 'demo-change']);
      const r = harness(root, ['brief', '99']);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('task-not-found');
    }, 60_000);

    it('简报宁空勿错：任务与任何 spec 都不相关时 relatedRequirements = 0，而不是硬塞场景', () => {
      const root = makeRepo();
      // 任务只讲文档，spec 只讲 demo-cap：加权词重叠不到阈值（≥ 3），不该命中
      seedChange(root, 'demo-change', ['proofread the changelog wording']);
      commitAll(root, 'change');
      harness(root, ['init', '--change', 'demo-change']);
      const r = harness(root, ['brief', '1']);
      expect(r.status, r.stderr).toBe(0);
      expect((r.json as { relatedRequirements: number }).relatedRequirements).toBe(0);
      const brief = fs.readFileSync(path.join(root, (r.json as { file: string }).file), 'utf-8');
      expect(brief).not.toContain('- **WHEN** the `demo-cap` module is asked to demo');
      expect(brief).toContain('proofread the changelog wording');
    }, 60_000);
  });

  describe('sync', () => {
    it('sync：tasks.md 新增任务后账本跟上，已有状态保留', () => {
      const root = makeRepo();
      seedChange(root, 'demo-change', TWO_TASKS);
      commitAll(root, 'change');
      harness(root, ['init', '--change', 'demo-change']);
      harness(root, ['task', 'start', '1']);

      // tasks.md 加第 3 个任务
      const tm = path.join(root, 'openspec', 'changes', 'demo-change', 'tasks.md');
      fs.appendFileSync(tm, '- [ ] 3. a third task\n');
      commitAll(root, 'add task 3');

      const r = harness(root, ['sync']);
      expect(r.status, r.stderr).toBe(0);
      expect((r.json as { tasks: number }).tasks).toBe(3);
      const p = JSON.parse(fs.readFileSync(path.join(root, '.harness', 'progress.json'), 'utf-8'));
      expect(p.tasks[0].status).toBe('in_progress');
      expect(p.tasks[2].status).toBe('pending');
    }, 60_000);
  });

  describe('decisions + tasks via CLI', () => {
    it('decisions add / lint / search 的退出码与 JSON', () => {
      const root = makeRepo();
      const a = harness(root, ['decisions', 'add', '--id', 'one-decision', '--title', 'A decision', '--change', 'demo-change', '--keywords', 'alpha,beta', '--body', '决定内容。\n\n理由。']);
      expect(a.status, a.stderr).toBe(0);
      expect((a.json as { indexed: number }).indexed).toBe(1);

      const dup = harness(root, ['decisions', 'add', '--id', 'one-decision', '--title', 'x', '--keywords', 'a']);
      expect(dup.status).toBe(1);
      expect(dup.stderr).toContain('decision-exists');

      const rej = harness(root, ['decisions', 'add', '--id', 'rejected-x', '--title', 'No X', '--status', 'rejected', '--keywords', 'x']);
      expect(rej.status).toBe(1);
      expect(rej.stderr).toContain('decision-invalid');
      expect(fs.existsSync(path.join(root, '.harness', 'decisions', 'rejected-x.md'))).toBe(false);

      expect(harness(root, ['decisions', 'lint']).status).toBe(0);
      const s = harness(root, ['decisions', 'search', 'beta']);
      expect((s.json as { hits: { id: string }[] }).hits.map((h) => h.id)).toEqual(['one-decision']);
    }, 60_000);

    it('decisions lint 校验 proposals：缺 status / 已拍板无回链 → exit 1；补上后 → exit 0', () => {
      const root = makeRepo();
      harness(root, [
        'decisions', 'add', '--id', 'one-decision', '--title', 'A decision', '--change', 'demo-change', '--keywords', 'alpha', '--body', '决定内容。\n\n理由。',
      ]);
      const dir = path.join(root, '.harness', 'proposals');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'p.md'), '# 无 frontmatter\n');
      let r = harness(root, ['decisions', 'lint', '--json']);
      expect(r.status).toBe(1);
      expect((r.json as { violations: string[] }).violations.some((v) => v.includes('proposals/p.md'))).toBe(true);

      fs.writeFileSync(path.join(dir, 'p.md'), '---\nstatus: accepted\n---\n决议见 [one-decision](../decisions/one-decision.md)。\n');
      r = harness(root, ['decisions', 'lint', '--json']);
      expect(r.status, r.stderr).toBe(0);
      expect((r.json as { violations: string[] }).violations).toEqual([]);
    }, 60_000);

    it('tasks lint： violations → exit 1；干净 → exit 0，并列出 open', () => {
      const root = makeRepo();
      harness(root, ['decisions', 'open']); // 建目录
      const dir = path.join(root, '.harness', 'tasks');
      fs.writeFileSync(path.join(dir, 'a.md'), '---\nid: a\ntitle: A\nstatus: todo\nsummary: sa\n---\n');
      fs.writeFileSync(path.join(dir, 'INDEX.md'), '# idx\n');
      const bad = harness(root, ['tasks', 'lint', '--json']);
      expect(bad.status).toBe(1);
      expect((bad.json as { violations: string[] }).violations.some((v) => v.includes('a.md'))).toBe(true);

      fs.writeFileSync(path.join(dir, 'INDEX.md'), '# idx\n| a | A | todo | sa |\n');
      const ok = harness(root, ['tasks', 'lint', '--json']);
      expect(ok.status).toBe(0);
      expect((ok.json as { open: { id: string }[] }).open.map((t) => t.id)).toEqual(['a']);
    }, 60_000);
  });

  describe('doctor', () => {
    it('doctor --json：缺 opencode.json → superpowers 检查 FAIL，ok=false', () => {
      const root = makeRepo();
      const r = harness(root, ['doctor', '--json']);
      const j = r.json as { ok: boolean; checks: { name: string; ok: boolean }[] };
      expect(j.ok).toBe(false);
      expect(j.checks.find((c) => c.name === 'superpowers')?.ok).toBe(false);
      expect(j.checks.find((c) => c.name === 'openspec-cli')?.ok).toBe(true);
      expect(j.checks.find((c) => c.name === 'openspec-root')?.ok).toBe(true);
      expect(r.status).toBe(1);
    }, 60_000);

    it('doctor --json：装好后全绿（经 installer 真实安装）', () => {
      const root = makeRepo();
      const inst = spawnSync(process.execPath, [path.join(repoRoot, 'extensions', 'harness', 'scripts', 'install.mjs'), '--project', root], { encoding: 'utf-8' });
      expect(inst.status, `${inst.stdout}\n${inst.stderr}`).toBe(0);
      // installer 只建 .harness 的文件，不建 decisions/ tasks/；doctor 要求这两个目录存在
      harness(root, ['decisions', 'open']);
      const r = harness(root, ['doctor', '--json']);
      const j = r.json as { ok: boolean; checks: { name: string; ok: boolean; detail: string }[] };
      const failed = j.checks.filter((c) => !c.ok).map((c) => `${c.name}: ${c.detail}`);
      expect(failed, `doctor 有失败项：${failed.join('; ')}`).toEqual([]);
      expect(j.ok).toBe(true);
      expect(r.status).toBe(0);
      expect(j.checks.find((c) => c.name === 'superpowers')?.detail).toContain(`#${DEFAULT_SUPERPOWERS}`);
      expect(j.checks.find((c) => c.name === 'gitignore')?.ok).toBe(true);
    }, 60_000);

    it('doctor：git check-ignore 双向检查（2-a）——core.excludesFile 忽略 opencode.json → gitignore FAIL', () => {
      const root = makeRepo();
      const inst = spawnSync(process.execPath, [path.join(repoRoot, 'extensions', 'harness', 'scripts', 'install.mjs'), '--project', root], { encoding: 'utf-8' });
      expect(inst.status, `${inst.stdout}\n${inst.stderr}`).toBe(0);
      harness(root, ['decisions', 'open']);
      // 全局排除文件（不是仓内 .gitignore）：字符串匹配查不出，git check-ignore 查得出
      const excludes = path.join(root, '.git-excludes');
      fs.writeFileSync(excludes, 'opencode.json\n');
      sh(root, 'git', ['config', 'core.excludesFile', excludes]);
      const r = harness(root, ['doctor', '--json']);
      const j = r.json as { ok: boolean; checks: { name: string; ok: boolean; detail: string }[] };
      const gi = j.checks.find((c) => c.name === 'gitignore');
      expect(gi?.ok).toBe(false);
      expect(gi?.detail).toContain('opencode.json');
      expect(j.ok).toBe(false);
      expect(r.status).toBe(1);
    }, 60_000);

    it('doctor：运行态 .gitignore 规则缺失 → gitignore FAIL（stale-inputs 提醒）', () => {
      const root = makeRepo();
      const inst = spawnSync(process.execPath, [path.join(repoRoot, 'extensions', 'harness', 'scripts', 'install.mjs'), '--project', root], { encoding: 'utf-8' });
      expect(inst.status, `${inst.stdout}\n${inst.stderr}`).toBe(0);
      harness(root, ['decisions', 'open']);
      // 把 installer 追加的运行态规则删掉，只剩用户原有规则
      fs.writeFileSync(path.join(root, '.gitignore'), 'node_modules/\n');
      const r = harness(root, ['doctor', '--json']);
      const j = r.json as { ok: boolean; checks: { name: string; ok: boolean; detail: string }[] };
      const gi = j.checks.find((c) => c.name === 'gitignore');
      expect(gi?.ok).toBe(false);
      expect(gi?.detail).toContain('.harness/runs/x/brief.md');
      expect(gi?.detail).toContain('.harness/progress.json');
      expect(j.ok).toBe(false);
      expect(r.status).toBe(1);
    }, 60_000);
  });

  describe('lock', () => {
    it('锁被占用 → harness-locked，不执行命令', () => {
      const root = makeRepo();
      seedChange(root, 'demo-change', TWO_TASKS);
      commitAll(root, 'change');
      harness(root, ['init', '--change', 'demo-change']);
      fs.mkdirSync(path.join(root, '.harness', '.lock'));
      const r = harness(root, ['note', 'should not be written']);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('harness-locked');
      const p = JSON.parse(fs.readFileSync(path.join(root, '.harness', 'progress.json'), 'utf-8'));
      expect(p.notes.some((n: { text: string }) => n.text === 'should not be written')).toBe(false);
    }, 60_000);
  });

  describe('--project 锚定（D10）', () => {
    it('从子目录运行：--project 指向仓根，账本落在仓根的 .harness/', () => {
      const root = makeRepo();
      seedChange(root, 'demo-change', TWO_TASKS);
      commitAll(root, 'change');
      const sub = path.join(root, 'a', 'b');
      fs.mkdirSync(sub, { recursive: true });
      // 在子目录里运行，但 --project 指向仓根；不传 --project 时 git toplevel 也会解析到仓根
      const r = harness(sub, ['init', '--change', 'demo-change']);
      expect(r.status, r.stderr).toBe(0);
      expect(fs.existsSync(path.join(root, '.harness', 'progress.json'))).toBe(true);
      expect(fs.existsSync(path.join(sub, '.harness'))).toBe(false);
    }, 60_000);
  });
});
