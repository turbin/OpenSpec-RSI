// lib 冒烟：在真实临时 git 仓里驱动 progress.mjs + paths.mjs，验证状态机 / 原子写 / Q17 恢复校验 / 锁。
// 用法：node extensions/harness/scripts/lib/smoke.mjs   （exit 0 = 全过）
// 它测的是库的行为契约，不是 CLI；CLI 的端到端验证见 test/extensions/harness-cli.test.ts。
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as D from './decisions.mjs';
import * as PA from './paths.mjs';
import * as P from './progress.mjs';
import * as T from './tasks.mjs';

const root = mkdtempSync(path.join(os.tmpdir(), 'harness-smoke-'));
const sh = (cmd) => execFileSync('sh', ['-c', cmd], { cwd: root, stdio: 'ignore' });
let ok = 0;
let bad = 0;
const check = (name, cond) => {
  if (cond) ok += 1;
  else {
    bad += 1;
    console.log(`  FAIL: ${name}`);
  }
};
const codeOf = (fn) => {
  try {
    fn();
    return null;
  } catch (e) {
    return e.code ?? e.message;
  }
};

// 显式给临时仓定 ident：CI 的 linux/windows runner 没有可自动探测的 git 身份，裸 commit 会 exit 128。
sh('git init -q && git config user.name harness-smoke && git config user.email harness-smoke@example.invalid && git commit -q --allow-empty -m init');
const c0 = P.headSha(root);

let p = P.newProgress({ root, change: 'demo', runId: P.newRunId() });
P.syncTasks(p, [
  { id: '1.1', description: 'task one', line: 3, sourcePath: path.join(root, 'tasks.md') },
  { id: '1.2', description: 'task two', line: 4, sourcePath: path.join(root, 'tasks.md') },
]);
check('base = HEAD', p.base === c0);
check('2 tasks pending', p.tasks.length === 2 && p.tasks.every((x) => x.status === 'pending'));
check('pending→done rejected', codeOf(() => P.transition(p, P.getTask(p, '1.1'), 'done')) === 'bad-transition');
check('unknown status rejected', codeOf(() => P.transition(p, P.getTask(p, '1.1'), 'nope')) === 'bad-state');
check('getTask by seq', P.getTask(p, 2).id === '1.2');
check('getTask missing', codeOf(() => P.getTask(p, 9)) === 'task-not-found');

const a = P.getTask(p, '1.1');
check('in_progress without root rejected', codeOf(() => P.transition(p, a, 'in_progress')) === 'root-required');
P.transition(p, a, 'in_progress', { root });
check('attempts incremented on start', a.attempts === 1);
check('base auto-recorded from HEAD', a.base === c0);
check('in_progress→done rejected (must review first)', codeOf(() => P.transition(p, a, 'done')) === 'bad-transition');

writeFileSync(path.join(root, 'b.txt'), 'b');
sh('git add b.txt && git commit -qm c2');
const c1 = P.headSha(root);
P.transition(p, a, 'needs_review');
P.transition(p, a, 'done');
a.head = c1;
P.saveProgress(root, p);
check('progress.json readable', P.readProgress(root).tasks.length === 2);
const md = readFileSync(P.progressMdPath(root), 'utf8');
check(
  'SDD ledger line format',
  new RegExp(`^Task 1: complete \\(commits ${c0.slice(0, 7)}\\.\\.${c1.slice(0, 7)}, review clean\\)$`, 'm').test(md),
);
check('no tmp files left', !existsSync(P.progressJsonPath(root) + `.${process.pid}.tmp`));
writeFileSync(P.progressJsonPath(root), '{oops');
check('corrupt json detected', codeOf(() => P.readProgress(root)) === 'progress-corrupt');

// base 规则：修复回合沿用原 base；回 pending 后重派则重取
{
  const q = P.newProgress({ root, change: 'x', runId: 'r2' });
  P.syncTasks(q, [{ id: '2.1', description: 'fix round', line: 1, sourcePath: 'x' }]);
  const t = P.getTask(q, '2.1');
  P.transition(q, t, 'in_progress', { root });
  const firstBase = t.base;
  P.transition(q, t, 'needs_review');
  P.transition(q, t, 'in_progress', { root });
  check('fix round keeps base', t.base === firstBase && t.attempts === 2);
  P.transition(q, t, 'blocked');
  check('→ pending clears commit range', P.transition(q, t, 'pending') && t.base === null && t.head === null);
  P.transition(q, t, 'in_progress', { root });
  check('re-dispatch takes fresh base', t.base === P.headSha(root));
}

// Q17-a：in_progress + 干净树 → pending（可重派），done 保持
P.saveProgress(root, p);
const b = P.getTask(p, '1.2');
P.transition(p, b, 'in_progress', { root });
P.saveProgress(root, p);
let r = P.recoverProgress(root, P.readProgress(root));
check('recover clean: in-flight → pending', P.getTask(r.progress, '1.2').status === 'pending');
check('recover clean: done stays done', P.getTask(r.progress, '1.1').status === 'done');
check('recover clean: not blocked', r.blocked === false);
check('recover clean: finding kind', r.findings.some((f) => f.kind === 'in-progress-dead'));

// Q17-b：in_progress + 脏树 → needs_confirm，blocked
P.transition(r.progress, P.getTask(r.progress, '1.2'), 'in_progress', { root });
writeFileSync(path.join(root, 'dirty.txt'), 'x');
mkdirSync(path.join(root, '.harness', 'runs'), { recursive: true });
writeFileSync(path.join(root, '.harness', 'runs', 'x.md'), 'ignored');
r = P.recoverProgress(root, r.progress);
check('recover dirty: needs confirm', P.getTask(r.progress, '1.2').status === 'needs_confirm');
check('recover dirty: blocked', r.blocked === true);
check('.harness runtime files not counted dirty', r.findings.find((f) => f.kind === 'in-progress-dirty').files.every((l) => !l.includes('.harness/')));
const mdConfirm = P.renderProgressMd(r.progress);
check('needs_confirm is visible in progress.md', mdConfirm.includes('### Task 2 — needs_confirm') && mdConfirm.includes('需人工确认'));
unlinkSync(path.join(root, 'dirty.txt'));
check('needs_confirm can be resolved to pending', P.transition(r.progress, P.getTask(r.progress, '1.2'), 'pending').status === 'pending');

// Q17-c：done 但 commit 不在分支 → 降级 pending
const c = P.getTask(r.progress, '1.2');
P.transition(r.progress, c, 'in_progress', { root });
P.transition(r.progress, c, 'needs_review');
P.transition(r.progress, c, 'done');
c.base = '0'.repeat(40);
c.head = '1'.repeat(40);
r = P.recoverProgress(root, r.progress);
check('recover: done with missing commits → pending', c.status === 'pending');
check('recover: finding recorded', r.findings.some((f) => f.kind === 'done-commit-missing' && f.detail.includes('0000000..1111111')));

// Q17-d：done 且 commit 在分支 → 保持
r = P.recoverProgress(root, r.progress);
check('recover: legit done stays', P.getTask(r.progress, '1.1').status === 'done');

// 锁
mkdirSync(path.join(root, PA.LOCK_FILE), { recursive: true });
let lockErr = null;
try {
  await P.withLock(root, () => {});
} catch (e) {
  lockErr = e.code;
}
check('second locker rejected', lockErr === 'harness-locked');
rmSync(path.join(root, PA.LOCK_FILE), { recursive: true, force: true });
const v = await P.withLock(root, async () => {
  const nested = await P.withLock(root, () => 'nested');
  return [42, nested];
});
check('lock acquired + reentrant', v[0] === 42 && v[1] === 'nested');
check('lock released', !existsSync(path.join(root, PA.LOCK_FILE)));

// config
check('default config ok', PA.loadConfig(root).decisions.dir === PA.DECISIONS_DIR);
writeFileSync(path.join(root, PA.CONFIG_FILE), JSON.stringify({ decisions: { dir: 'elsewhere' } }));
check('decisions.dir is fixed', codeOf(() => PA.loadConfig(root)) === 'config-invalid');
writeFileSync(path.join(root, PA.CONFIG_FILE), '{bad');
check('corrupt config detected', codeOf(() => PA.loadConfig(root)) === 'config-corrupt');
rmSync(path.join(root, PA.CONFIG_FILE), { force: true });

// tasks 待办池（D9）：正常路径必须可用，不能只会报错
mkdirSync(path.join(root, PA.TASKS_DIR), { recursive: true });
const writeTask = (id, status) =>
  writeFileSync(
    path.join(root, PA.TASKS_DIR, `${id}.md`),
    ['---', `id: ${id}`, `title: t ${id}`, `status: ${status}`, `summary: s ${id}`, '---', 'body'].join('\n'),
  );
writeTask('a', 'todo');
writeTask('b', 'done');
writeFileSync(path.join(root, PA.TASKS_DIR, T.INDEX_FILE), '# idx\n| a | t a | todo | s a |\n| b | t b | done | s b |\n');
const tl = T.lintTasks(root);
check('tasks: consistent pool is clean', tl.violations.length === 0);
check('tasks: open lists only non-done', tl.open.length === 1 && tl.open[0].id === 'a');
writeTask('c', '已完成');
check('tasks: status outside the four states flagged', T.lintTasks(root).violations.some((v) => v.includes('c.md') && v.includes('状态')));
rmSync(path.join(root, PA.TASKS_DIR, 'c.md'), { force: true });

// decisions（D7 / Q13）：fail-closed 的 add + 索引字节一致
const noReason = codeOf(() => D.addDecision(root, { id: 'rej', title: 'x', status: 'rejected', keywords: ['k'] }));
check('decisions: rejected without reason refused', noReason === 'decision-invalid');
check('decisions: refused add leaves no file', !existsSync(path.join(root, PA.DECISIONS_DIR, 'rej.md')));
D.addDecision(root, { id: 'acc', title: 'accepted one', change: 'demo', keywords: ['a', 'b'], body: '决定内容一行。\n\n理由。' });
D.addDecision(root, { id: 'rej', title: 'rejected one', change: 'demo', status: 'rejected', keywords: ['a'], body: '否决理由。' });
D.writeIndex(root);
check('decisions: lint clean after index', D.lintDecisions(root).length === 0);
const listed = D.listDecisions(root);
check('decisions: summary = first body line', listed.find((d) => d.id === 'acc').summary === '决定内容一行。');
appendFileSync(path.join(root, PA.DECISIONS_DIR, D.INDEX_FILE), 'tamper\n');
check('decisions: tampered index flagged', D.lintDecisions(root).some((v) => v.includes('不一致')));
D.writeIndex(root);
check('decisions: regenerated index clean', D.lintDecisions(root).length === 0);

// proposals（Round 4 1-a）：必须有 status frontmatter；已拍板的必须回链到存在的 decision
mkdirSync(path.join(root, PA.PROPOSALS_DIR), { recursive: true });
writeFileSync(path.join(root, PA.PROPOSALS_DIR, 'no-status.md'), '正文无 frontmatter。\n');
check('proposals: missing frontmatter flagged', D.lintProposals(root).some((v) => v.includes('no-status.md') && v.includes('frontmatter')));
writeFileSync(path.join(root, PA.PROPOSALS_DIR, 'bad-status.md'), '---\nstatus: maybe\n---\n正文。\n');
check('proposals: status outside proposed|accepted|rejected flagged', D.lintProposals(root).some((v) => v.includes('bad-status.md') && v.includes('status')));
writeFileSync(path.join(root, PA.PROPOSALS_DIR, 'no-link.md'), '---\nstatus: accepted\n---\n正文无回链。\n');
check('proposals: accepted without decision backlink flagged', D.lintProposals(root).some((v) => v.includes('no-link.md') && v.includes('回链')));
writeFileSync(path.join(root, PA.PROPOSALS_DIR, 'link.md'), '---\nstatus: accepted\n---\n决定见 [acc](decisions/acc.md) 与 [ghost](decisions/ghost.md)。\n');
check('proposals: backlink to missing decision flagged', D.lintProposals(root).some((v) => v.includes('link.md') && v.includes('ghost')));
writeFileSync(path.join(root, PA.PROPOSALS_DIR, 'proposed.md'), '---\nstatus: proposed\n---\n未拍板，无需回链。\n');
check('proposals: proposed status needs no backlink', !D.lintProposals(root).some((v) => v.includes('proposed.md')));
check('decisions lint merges proposal violations', D.lintDecisions(root).some((v) => v.includes('proposals/')));
rmSync(path.join(root, PA.PROPOSALS_DIR, 'no-status.md'), { force: true });
rmSync(path.join(root, PA.PROPOSALS_DIR, 'bad-status.md'), { force: true });
rmSync(path.join(root, PA.PROPOSALS_DIR, 'no-link.md'), { force: true });
writeFileSync(path.join(root, PA.PROPOSALS_DIR, 'link.md'), '---\nstatus: accepted\n---\n决定见 [acc](decisions/acc.md)。\n');
check('proposals: clean pool passes', D.lintProposals(root).length === 0);
check('decisions: lint clean with proposals', D.lintDecisions(root).length === 0);
rmSync(path.join(root, PA.PROPOSALS_DIR), { recursive: true, force: true });

rmSync(root, { recursive: true, force: true });
console.log(`smoke: ${ok} ok, ${bad} failed`);
process.exit(bad ? 1 : 0);
