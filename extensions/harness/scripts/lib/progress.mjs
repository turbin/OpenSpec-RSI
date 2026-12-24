// progress — .harness 运行账本的唯一写者（决策 Q16）。
//
// 机读权威 = .harness/progress.json（本模块原子写）；人读投影 = .harness/progress.md（由 JSON 生成）。
// 状态迁移只经这里：agent 不手改 JSON。运行态默认 git-ignore，不进 e2e 指纹输入集。
import { execFileSync } from 'node:child_process';
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, writeSync } from 'node:fs';
import path from 'node:path';
import { LOCK_FILE, PROGRESS_JSON, PROGRESS_MD, RUNS_DIR, nowIso, today } from './paths.mjs';

/**
 * 任务状态（Q16）：
 *   pending        待派发
 *   in_progress    实现 agent 持有中
 *   needs_review   实现已回报，等待审查
 *   blocked        被外部依赖卡住（blockedReason 必填）
 *   needs_confirm  恢复校验发现「进行中 + 工作树有未提交改动」，等人工裁决（Q17-B）
 *   done           终态：审查通过且 commit 区间在当前分支上
 */
export const TASK_STATUSES = Object.freeze(['pending', 'in_progress', 'needs_review', 'blocked', 'needs_confirm', 'done']);
export const PHASES = Object.freeze(['planning', 'applying', 'final_review', 'finished']);

/** 普通迁移表（agent 经 CLI 触发）。恢复校验的强制修正走 forceStatus，不经此表。 */
export const TRANSITIONS = Object.freeze({
  pending: ['in_progress', 'blocked'],
  in_progress: ['needs_review', 'blocked'],
  needs_review: ['in_progress', 'done', 'blocked'],
  blocked: ['pending', 'in_progress'],
  needs_confirm: ['pending', 'in_progress', 'done'],
  // done 是终态；唯一出口是 recoverProgress 的系统纠错（commit 不在分支上）。
  done: [],
});

export class HarnessError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** git 调用：失败即抛，stderr 丢弃避免污染输出。 */
export function git(root, ...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}

/** 容错版：任何失败返回 fallback（用于「是否存在/是否干净」这类探测）。 */
function gitTry(root, args, fallback) {
  try {
    return git(root, ...args);
  } catch {
    return fallback;
  }
}

export const shortSha = (sha) => (sha ? String(sha).slice(0, 7) : null);

export function newRunId() {
  return `${today().replace(/-/g, '')}-${Math.random().toString(36).slice(2, 8)}`;
}

export function progressJsonPath(root) {
  return path.join(root, PROGRESS_JSON);
}
export function progressMdPath(root) {
  return path.join(root, PROGRESS_MD);
}
export function runsDir(root) {
  return path.join(root, RUNS_DIR);
}

/** 原子写：同目录临时文件 + fsync + rename。 */
export function writeFileAtomic(file, content) {
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  const fd = openSync(tmp, 'w');
  try {
    writeSync(fd, content);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(tmp, file);
}

const held = new Set();
/** 进程级互斥：mkdir 原子锁。同进程重入直接放行（嵌套 withLock）。 */
export async function withLock(root, fn) {
  const lockDir = path.join(root, LOCK_FILE);
  if (held.has(lockDir)) return fn();
  mkdirSync(path.dirname(lockDir), { recursive: true });
  try {
    mkdirSync(lockDir);
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
    throw new HarnessError('harness-locked', `另一个 harness 进程持有锁 ${LOCK_FILE}；若确认无并发运行可删除该目录后重试`);
  }
  held.add(lockDir);
  try {
    return await fn();
  } finally {
    held.delete(lockDir);
    rmSync(lockDir, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------------------
// 读写
// ---------------------------------------------------------------------------

export function readProgress(root) {
  const file = progressJsonPath(root);
  if (!existsSync(file)) return null;
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    throw new HarnessError('progress-corrupt', `${PROGRESS_JSON} 不是合法 JSON：${err.message}`);
  }
  if (!parsed || typeof parsed !== 'object' || !parsed.version || !Array.isArray(parsed.tasks)) {
    throw new HarnessError('progress-corrupt', `${PROGRESS_JSON} 结构不合法（需 version 与 tasks[]）`);
  }
  // 早期版本没有 history[]；读入时补齐，后续 applyStatus 才能安全 push。
  if (!Array.isArray(parsed.history)) parsed.history = [];
  if (!Array.isArray(parsed.notes)) parsed.notes = [];
  for (const t of parsed.tasks) {
    if (!Array.isArray(t.minorFindings)) t.minorFindings = [];
    t.attempts ??= 0;
    t.reviewRounds ??= 0;
  }
  return parsed;
}

export function headSha(root) {
  return gitTry(root, ['rev-parse', 'HEAD'], null);
}

export function currentBranch(root) {
  return gitTry(root, ['branch', '--show-current'], null) ?? 'HEAD';
}

export function newProgress({ root, change, schemaName = null, runId }) {
  return {
    version: 1,
    runId,
    change,
    schemaName,
    phase: 'planning',
    branch: currentBranch(root),
    createdAt: nowIso(),
    updatedAt: nowIso(),
    base: headSha(root),
    worktree: root,
    tasks: [],
    notes: [],
    history: [],
  };
}

/** 由 OpenSpec `instructions apply --json` 的 tasks[] 同步任务清单（保留已有状态）。 */
export function syncTasks(progress, tasksFromCli) {
  const ids = tasksFromCli.map((t) => String(t.id));
  const existing = new Map(progress.tasks.map((t) => [t.id, t]));
  progress.tasks = tasksFromCli.map((t, idx) => {
    const id = String(t.id);
    const prev = existing.get(id);
    return {
      id,
      seq: idx + 1,
      description: t.description,
      line: t.line,
      sourcePath: t.sourcePath,
      status: prev?.status ?? 'pending',
      base: prev?.base ?? null,
      head: prev?.head ?? null,
      attempts: prev?.attempts ?? 0,
      worktree: prev?.worktree ?? null,
      session: prev?.session ?? null,
      reviewRounds: prev?.reviewRounds ?? 0,
      minorFindings: prev?.minorFindings ?? [],
      doneAt: prev?.doneAt ?? null,
      blockedReason: prev?.blockedReason ?? null,
      brief: prev?.brief ?? null,
    };
  });
  // tasks.md 里被删掉的任务不静默丢弃：记入 notes，便于人工核对。
  for (const t of existing.values()) {
    if (!ids.includes(t.id)) {
      progress.notes.push({ at: nowIso(), task: null, kind: 'task-removed', text: `任务 ${t.id}（seq ${t.seq}）已不在 tasks.md 中，原状态 ${t.status}` });
    }
  }
  return progress;
}

export function getTask(progress, id) {
  const key = String(id);
  const task = progress.tasks.find((t) => t.id === key) ?? progress.tasks.find((t) => String(t.seq) === key);
  if (!task) throw new HarnessError('task-not-found', `任务 ${id} 不在账本中（共 ${progress.tasks.length} 个）`);
  return task;
}

export function transition(progress, task, to, { root } = {}) {
  if (!TASK_STATUSES.includes(to)) throw new HarnessError('bad-state', `未知任务状态 ${to}`);
  if (!TRANSITIONS[task.status].includes(to)) {
    throw new HarnessError('bad-transition', `任务 ${task.id} 不能从 ${task.status} 迁移到 ${to}`);
  }
  if (to === 'in_progress' && !root) {
    throw new HarnessError('root-required', `任务 ${task.id} 进入 in_progress 需要 root 以记录 base commit`);
  }
  applyStatus(progress, task, to, root);
  return task;
}

/** 恢复校验专用强制修正（Q17）：账本与 git 不符时绕过 TRANSITIONS。仅 recoverProgress 使用。 */
function forceStatus(progress, task, to) {
  applyStatus(progress, task, to, null);
}

function applyStatus(progress, task, to, root) {
  const from = task.status;
  if (to === 'in_progress') {
    // attempts 计「派发次数」：每次进入 in_progress 即一次新的尝试（首派 / 重派 / 修复回合都算）。
    // base 规则：从 pending/blocked 进入 = 新一轮派发，base 取当前 HEAD；
    // 从 needs_review/needs_confirm 进入 = 同一轮的修复回合，沿用原 base，
    // 这样账本行的 base..head 覆盖该任务的全部 commit，而不是只有最后一轮修复。
    const fresh = from === 'pending' || from === 'blocked';
    task.attempts = (task.attempts ?? 0) + 1;
    if (fresh || !task.base) task.base = headSha(root);
    task.worktree = root;
    task.head = null;
    task.doneAt = null;
  }
  if (to === 'done') task.doneAt = nowIso();
  // 回到 pending 意味着「从未做过」：清掉上一次尝试的 commit 区间，下次派发重新取 base。
  if (to === 'pending') {
    task.base = null;
    task.head = null;
    task.doneAt = null;
  }
  if (to !== 'blocked' && to !== 'needs_confirm') task.blockedReason = null;
  if (to === 'pending' || to === 'done') task.session = null;
  task.status = to;
  task.updatedAt = nowIso();
  progress.history.push({ at: nowIso(), task: task.id, from, to });
}

export function addNote(progress, taskId, text, kind = 'note') {
  if (taskId) getTask(progress, taskId);
  progress.notes.push({ at: nowIso(), task: taskId ? String(taskId) : null, kind, text });
}

export function saveProgress(root, progress) {
  progress.updatedAt = nowIso();
  writeFileAtomic(progressJsonPath(root), `${JSON.stringify(progress, null, 2)}\n`);
  writeFileAtomic(progressMdPath(root), renderProgressMd(progress));
}

// ---------------------------------------------------------------------------
// Q17-B 恢复校验：以 git 为准
//   commit 可信（它在 git 里）；「进行中」状态不可信（进程已随会话消失）。
// ---------------------------------------------------------------------------

export function commitExists(root, sha) {
  if (!sha) return false;
  return gitTry(root, ['cat-file', '-e', `${sha}^{commit}`], 1) === '';
}

/** [base, head] 区间是否完整落在 ref（默认 HEAD）的历史里。 */
export function rangeContained(root, base, head, ref = 'HEAD') {
  if (!commitExists(root, base) || !commitExists(root, head)) return false;
  // ref..head 为空 ⇔ head 是 ref 的祖先；ref..base 为空 ⇔ base 是 ref 的祖先。
  return gitTry(root, ['rev-list', '--count', `${ref}..${head}`], '1') === '0' && gitTry(root, ['rev-list', '--count', `${ref}..${base}`], '1') === '0';
}

/** 未提交改动（含未跟踪文件）；排除 .harness/ 自身的运行态。 */
export function dirtyFiles(root) {
  return gitTry(root, ['status', '--porcelain=v1', '--untracked-files=normal'], '')
    .split('\n')
    .map((l) => l.trimEnd())
    .filter(Boolean)
    .filter((l) => !/[ /]\.harness\//.test(l));
}

export function hasUncommittedWork(root) {
  return dirtyFiles(root).length > 0;
}

/**
 * 校验并修正账本，返回 { progress, findings, blocked }。
 *  - done：commit 区间不在当前分支 → 回退 pending 重做。
 *  - in_progress / needs_review：子 agent 已死。工作树有未提交改动 → needs_confirm（人工确认）；
 *    干净 → pending（可重派）。
 *  blocked=true 表示存在需人工确认的项，编排器不得自动继续。
 */
export function recoverProgress(root, progress, { applyState } = {}) {
  const findings = [];
  let blocked = false;
  const dirty = dirtyFiles(root);

  for (const task of progress.tasks) {
    if (task.status === 'done') {
      if (task.base && task.head && !rangeContained(root, task.base, task.head)) {
        const range = `${shortSha(task.base)}..${shortSha(task.head)}`;
        forceStatus(progress, task, 'pending');
        task.base = null;
        task.head = null;
        task.doneAt = null;
        findings.push({ task: task.seq, kind: 'done-commit-missing', detail: `${range} 不在当前分支，已回退为待重做` });
      } else if (applyState) {
        const live = applyState.tasks.find((t) => String(t.id) === task.id);
        if (live && !live.done) {
          findings.push({ task: task.seq, kind: 'done-unchecked', detail: '账本 done 但 tasks.md 未勾选，勾选步骤将补上' });
        }
      }
    } else if (task.status === 'in_progress' || task.status === 'needs_review') {
      if (dirty.length > 0) {
        forceStatus(progress, task, 'needs_confirm');
        task.session = null;
        task.blockedReason = `恢复时工作树有 ${dirty.length} 个未提交改动，需人工确认`;
        findings.push({
          task: task.seq,
          kind: 'in-progress-dirty',
          detail: `工作树有 ${dirty.length} 个未提交改动，标为需人工确认`,
          files: dirty,
        });
        blocked = true;
      } else {
        forceStatus(progress, task, 'pending');
        findings.push({ task: task.seq, kind: 'in-progress-dead', detail: '无未提交改动，子 agent 已随会话终止，可重派' });
      }
    } else if (task.status === 'needs_confirm') {
      blocked = true;
      findings.push({ task: task.seq, kind: 'needs-confirm', detail: `等待人工确认：${task.blockedReason ?? '未说明原因'}` });
    }
  }
  return { progress, findings, blocked };
}

// ---------------------------------------------------------------------------
// progress.md 投影
// ---------------------------------------------------------------------------

/** SDD 兼容行：Task N: complete (commits <base7>..<head7>, review clean) */
export function sddLedgerLine(task) {
  if (task.status !== 'done') return null;
  const range = task.base && task.head ? `${shortSha(task.base)}..${shortSha(task.head)}` : 'no-commits';
  return `Task ${task.seq}: complete (commits ${range}, review clean)`;
}

export function renderProgressMd(p) {
  const L = [];
  L.push('# Progress');
  L.push('');
  L.push('> 由 `harness.mjs` 从 `progress.json` 生成，请勿手改。进展摘要用 `node .harness/harness.mjs note "…"` 追加。');
  L.push('');
  L.push('## Current');
  L.push('');
  L.push(`- change: \`${p.change}\``);
  L.push(`- run: \`${p.runId}\``);
  L.push(`- phase: **${p.phase}**`);
  L.push(`- branch: \`${p.branch}\``);
  L.push(`- base: \`${shortSha(p.base)}\``);
  if (p.worktree) L.push(`- worktree: \`${p.worktree}\``);
  L.push(`- updated: ${p.updatedAt}`);
  const done = p.tasks.filter((t) => t.status === 'done').length;
  L.push(`- tasks: ${done}/${p.tasks.length} done`);
  L.push('');
  L.push('## Ledger (SDD-compatible)');
  L.push('');
  const ledger = p.tasks.map(sddLedgerLine).filter(Boolean);
  L.push(...(ledger.length > 0 ? ledger : ['<!-- 尚无已完成任务 -->']));
  L.push('');

  const active = p.tasks.filter((t) => ['in_progress', 'blocked', 'needs_review', 'needs_confirm'].includes(t.status));
  if (active.length > 0) {
    L.push('## In flight');
    L.push('');
    for (const t of active) {
      L.push(`### Task ${t.seq} — ${t.status}`);
      L.push('');
      L.push(`- id: \`${t.id}\` · ${t.description}`);
      if (t.base) L.push(`- base: \`${shortSha(t.base)}\``);
      if (t.head) L.push(`- head: \`${shortSha(t.head)}\``);
      L.push(`- attempts: ${t.attempts} · review rounds: ${t.reviewRounds}`);
      if (t.worktree) L.push(`- worktree: \`${t.worktree}\``);
      if (t.session) L.push(`- session: \`${t.session}\``);
      if (t.blockedReason) L.push(`- reason: ${t.blockedReason}`);
      if (t.minorFindings.length > 0) {
        L.push(`- parked minor findings: ${t.minorFindings.length}`);
        for (const f of t.minorFindings) L.push(`  - ${f}`);
      }
      L.push('');
      L.push('进展摘要 / 下一步：');
      L.push('');
      const notes = p.notes.filter((n) => n.task === t.id).slice(-5);
      L.push(...(notes.length > 0 ? notes.map((n) => `- _${n.at.slice(11, 16)}_ ${n.text}`) : ['- （暂无）']));
      L.push('');
    }
  }

  const recentDone = p.tasks.filter((t) => t.status === 'done').slice(-3).reverse();
  if (recentDone.length > 0) {
    L.push('## Recently completed');
    L.push('');
    for (const t of recentDone) {
      const notes = p.notes.filter((n) => n.task === t.id && n.kind !== 'dispatch').slice(-2);
      const summary = notes.length > 0 ? ` — ${notes.map((n) => n.text).join('；')}` : '';
      L.push(`- Task ${t.seq} (${t.id}) ${t.base && t.head ? `\`${shortSha(t.base)}..${shortSha(t.head)}\`` : ''}${summary}`);
    }
    L.push('');
  }

  const pending = p.tasks.filter((t) => t.status === 'pending');
  if (pending.length > 0) {
    L.push(`## Pending (${pending.length})`);
    L.push('');
    for (const t of pending) L.push(`- [ ] ${t.seq}. ${t.description}`);
    L.push('');
  }

  const general = p.notes.filter((n) => !n.task).slice(-10);
  if (general.length > 0) {
    L.push('## Notes');
    L.push('');
    for (const n of general) L.push(`- _${n.at.slice(0, 16).replace('T', ' ')}_ ${n.text}`);
    L.push('');
  }
  return `${L.join('\n')}\n`;
}
