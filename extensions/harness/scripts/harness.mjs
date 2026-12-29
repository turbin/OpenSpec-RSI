#!/usr/bin/env node
// harness.mjs — .harness 控制面 CLI（零运行时依赖；Node ≥ 22）。
//
// 账本纪律：progress.json 只由本 CLI（经 lib/progress.mjs）写；agent 不手改 JSON。
// 运行态（progress.json / progress.md / runs/ / .lock）默认 git-ignore；稳定资产（decisions/ tasks/）随 git。
//
// 定位 .harness/ 一律按代码工程仓根（git rev-parse --show-toplevel），不跟 OpenSpec store 走（D10）。
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as B from './lib/brief.mjs';
import * as D from './lib/decisions.mjs';
import { DECISIONS_DIR, TASKS_DIR, harnessRoot, loadConfig, resolveProjectRoot } from './lib/paths.mjs';
import * as P from './lib/progress.mjs';
import * as T from './lib/tasks.mjs';

const HELP = `harness — .harness 控制面

用法：node .harness/harness.mjs <command> [args]

账本（progress.json 由脚本唯一写入；进展摘要用 note）
  init   --change <id> [--schema <name>]        用 openspec status/instructions 建立本次 run 的账本
  sync                                           重新读取 tasks.md，同步任务清单（保留状态）
  task start <id> [--session <id>] [--worktree <path>]   派发：记录 base/HEAD、attempts+1
  task review <id>                               实现已回报，进入审查
  task complete <id> --head <sha> [--rounds N] [--parked "…"]  审查通过；head 必须在当前分支上
  task block <id> --reason "…"                   被外部依赖卡住
  task confirm <id> (--keep | --discard)         人工裁决 needs_confirm：keep=保留工作树继续；discard=回 pending 重做
  note   "…" [--task <id>]                       追加进展摘要 / 下一步（进入 progress.md）
  status                                         打印账本摘要
  recover                                        以 git 为准校验账本并修正（Q17-B）；blocked 时不自动继续

派发简报（Q15-A）
  brief  <id>                                    由 openspec instructions apply --json 生成 .harness/runs/<run>/task-<id>-brief.md

决策档案（D7 / Q13）
  decisions add --id <kebab> --title "…" --change <id> [--status accepted|rejected] --keywords a,b
  decisions index                                生成/刷新 decisions/INDEX.md
  decisions lint                                 校验决策/提案文件与索引一致
  decisions search "…"                           按 id/摘要/关键词检索

待办池（D9）
  tasks lint                                     校验 .harness/tasks 与 INDEX 双向一致，并列出未完成项

诊断
  doctor                                         检查 git / openspec CLI / superpowers / 目录布局

通用：--project <root>（默认 git 仓根） --json（status/recover/tasks lint/doctor 输出 JSON）
`;

function parse(argv) {
  const pos = [];
  const flags = {};
  // 无值开关：出现即为 true。不列入这里的话，`--keep --discard` 会把 --discard 当成 --keep 的「值」。
  const BOOL_FLAGS = new Set(['keep', 'discard']);
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--json') {
      flags.json = true;
    } else if (a.startsWith('--')) {
      const key = a.slice(2);
      if (BOOL_FLAGS.has(key)) {
        flags[key] = true;
        continue;
      }
      const next = argv[i + 1];
      if (next === undefined) fail('usage', `${a} 需要一个值`);
      flags[key] = next;
      i += 1;
    } else pos.push(a);
  }
  return { pos, flags };
}

function fail(code, message) {
  const err = new Error(message);
  err.code = code;
  throw err;
}

function run(cmd, args, cwd) {
  return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

// ---------------------------------------------------------------------------
// openspec 桥接：CLI 输出是权威；找不到 CLI 即报错，不猜。
// ---------------------------------------------------------------------------

/**
 * 定位 openspec CLI：优先 PATH 里的 `openspec`（或 OPENSPEC_BIN 覆盖）；
 * 没有时回退到本仓的 bin/openspec.js（开发形态 / dogfooding），再不行才报错。
 * 返回 { cmd, prefix }。
 */
function findOpenspec(root) {
  if (process.env.OPENSPEC_BIN) {
    const [cmd, ...prefix] = process.env.OPENSPEC_BIN.split(/\s+/);
    return { cmd, prefix };
  }
  try {
    execFileSync('openspec', ['--version'], { stdio: 'ignore' });
    return { cmd: 'openspec', prefix: [] };
  } catch {
    const local = path.join(root, 'bin', 'openspec.js');
    if (existsSync(local)) return { cmd: process.execPath, prefix: [local] };
    return { cmd: 'openspec', prefix: [] }; // 让后续调用以 ENOENT 失败，报错信息里带提示
  }
}

function openspecJson(args, cwd) {
  const bin = findOpenspec(cwd);
  let raw;
  try {
    raw = run(bin.cmd, [...bin.prefix, ...args], cwd);
  } catch (e) {
    const hint = bin.cmd === 'openspec' ? '（PATH 里没有 openspec；可设 OPENSPEC_BIN="node <path>/bin/openspec.js"）' : '';
    fail('openspec-failed', `${bin.cmd} ${[...bin.prefix, ...args].join(' ')} 失败${hint}：${(e.stderr || e.message || '').toString().trim()}`);
  }
  try {
    return JSON.parse(raw);
  } catch {
    fail('openspec-bad-json', `${bin.cmd} ${args.join(' ')} 输出不是 JSON（遥测提示混入？设 OPENSPEC_TELEMETRY=0）`);
  }
}

function readIfExists(file) {
  return existsSync(file) ? readFileSync(file, 'utf8') : null;
}

/** 2-a：git check-ignore 探测（exit 0 = 被忽略；1 = 未忽略；其它 = null 未知，不参与判定）。 */
function isGitIgnored(root, rel) {
  try {
    execFileSync('git', ['check-ignore', '-q', rel], { cwd: root, stdio: 'ignore' });
    return true;
  } catch (e) {
    return e?.status === 1 ? false : null;
  }
}

/** 全局约束：从 design.md 的「Global Constraints / 全局约束」节抽条目；没有就空。 */
function extractGlobalConstraints(designMd) {
  if (!designMd) return [];
  const lines = designMd.split(/\r?\n/);
  const out = [];
  let inBlock = false;
  for (const raw of lines) {
    if (/^##+ .*(Global Constraints|全局约束)/i.test(raw)) {
      inBlock = true;
      continue;
    }
    if (inBlock && /^## /.test(raw)) break;
    if (inBlock && /^\s*- /.test(raw)) out.push(raw.replace(/^\s*- /, '').trim());
  }
  return out;
}

// ---------------------------------------------------------------------------
// commands
// ---------------------------------------------------------------------------

async function cmdInit(root, flags) {
  const change = flags.change ?? fail('usage', 'init 需要 --change <id>');
  const status = openspecJson(['status', '--change', change, '--json'], root);
  const apply = openspecJson(['instructions', 'apply', '--change', change, '--json'], root);
  const existing = P.readProgress(root);
  if (existing && existing.change === change && !flags.fresh) {
    fail('progress-exists', `已有 ${change} 的账本（run ${existing.runId}）；要重建请加 --fresh（会丢失进行中状态）`);
  }
  const runId = P.newRunId();
  const progress = P.newProgress({ root, change, schemaName: status.schemaName, runId });
  progress.changeDir = apply.changeDir;
  progress.planningHome = status.planningHome;
  P.syncTasks(progress, apply.tasks);
  progress.phase = 'applying';
  P.saveProgress(root, progress);
  return { runId, change, tasks: progress.tasks.length, base: P.shortSha(progress.base), file: path.relative(root, P.progressJsonPath(root)) };
}

async function cmdSync(root) {
  const progress = mustProgress(root);
  const apply = openspecJson(['instructions', 'apply', '--change', progress.change, '--json'], root);
  P.syncTasks(progress, apply.tasks);
  P.saveProgress(root, progress);
  return { tasks: progress.tasks.length, done: apply.progress };
}

async function cmdTaskStart(root, id, flags) {
  const progress = mustProgress(root);
  const task = P.getTask(progress, id);
  P.transition(progress, task, 'in_progress', { root });
  task.session = flags.session ?? null;
  if (flags.worktree) task.worktree = path.resolve(flags.worktree);
  P.addNote(progress, task.id, `派发（第 ${task.attempts} 次）${flags.session ? `，session ${flags.session}` : ''}`, 'dispatch');
  P.saveProgress(root, progress);
  return { task: task.id, status: task.status, base: P.shortSha(task.base), attempts: task.attempts, worktree: task.worktree };
}

async function cmdTaskReview(root, id, flags) {
  const progress = mustProgress(root);
  const task = P.getTask(progress, id);
  P.transition(progress, task, 'needs_review');
  if (flags.head) task.head = flags.head;
  P.saveProgress(root, progress);
  return { task: task.id, status: task.status, head: P.shortSha(task.head) };
}

async function cmdTaskComplete(root, id, flags) {
  const progress = mustProgress(root);
  const task = P.getTask(progress, id);
  const head = flags.head ?? fail('usage', 'task complete 需要 --head <sha>（审查通过时确认的 commit）');
  if (!P.commitExists(root, head)) fail('head-missing', `${head} 不是当前仓里的 commit`);
  // Q17：commit 区间必须在当前分支上，否则「完成」是假的。
  if (!P.rangeContained(root, task.base ?? head, head)) {
    fail('head-not-on-branch', `${P.shortSha(task.base)}..${P.shortSha(head)} 不在当前分支（${P.currentBranch(root)}）的历史里`);
  }
  if (flags.rounds) task.reviewRounds = Number(flags.rounds);
  if (flags.parked) task.minorFindings = String(flags.parked).split(';').map((s) => s.trim()).filter(Boolean);
  P.transition(progress, task, 'done');
  task.head = head;
  P.saveProgress(root, progress);
  return { task: task.id, status: 'done', range: `${P.shortSha(task.base)}..${P.shortSha(head)}`, parked: task.minorFindings.length };
}

async function cmdTaskBlock(root, id, flags) {
  const progress = mustProgress(root);
  const task = P.getTask(progress, id);
  const reason = flags.reason ?? fail('usage', 'task block 需要 --reason "…"');
  P.transition(progress, task, 'blocked');
  task.blockedReason = reason;
  P.addNote(progress, task.id, reason, 'blocked');
  P.saveProgress(root, progress);
  return { task: task.id, status: 'blocked', reason };
}

async function cmdTaskConfirm(root, id, flags) {
  const progress = mustProgress(root);
  const task = P.getTask(progress, id);
  if (task.status !== 'needs_confirm') fail('bad-transition', `任务 ${task.id} 不在 needs_confirm（当前 ${task.status}）`);
  if (flags.keep && flags.discard) fail('usage', '--keep 与 --discard 只能选一个');
  if (!flags.keep && !flags.discard) fail('usage', 'task confirm 需要 --keep（保留工作树继续）或 --discard（回 pending 重做）');
  if (flags.keep) {
    P.transition(progress, task, 'in_progress', { root });
  } else {
    P.transition(progress, task, 'pending');
  }
  P.addNote(progress, task.id, flags.keep ? '人工确认：保留工作树未提交改动，继续本任务' : '人工确认：放弃未提交改动，回 pending 重做', 'confirm');
  P.saveProgress(root, progress);
  return { task: task.id, status: task.status };
}

async function cmdNote(root, text, flags) {
  const progress = mustProgress(root);
  if (!text) fail('usage', 'note 需要一段文本');
  P.addNote(progress, flags.task ?? null, text, flags.kind ?? 'note');
  P.saveProgress(root, progress);
  return { noted: true, task: flags.task ?? null };
}

async function cmdStatus(root) {
  const progress = P.readProgress(root);
  if (!progress) return null;
  return {
    change: progress.change,
    runId: progress.runId,
    phase: progress.phase,
    branch: progress.branch,
    base: P.shortSha(progress.base),
    tasks: progress.tasks.map((t) => ({
      id: t.id,
      status: t.status,
      attempts: t.attempts,
      base: P.shortSha(t.base),
      head: P.shortSha(t.head),
      blocked: t.blockedReason ?? undefined,
    })),
    blocked: progress.tasks.some((t) => t.status === 'needs_confirm' || t.status === 'blocked'),
  };
}

async function cmdRecover(root, flags) {
  const progress = P.readProgress(root);
  if (!progress) return { findings: [], blocked: false, note: '无账本' };
  // Q17：tasks.md 勾选与账本一致性校验依赖 openspec CLI；CLI 不可用时跳过该检查（git 校验仍是权威）。
  let applyState = null;
  try {
    applyState = openspecJson(['instructions', 'apply', '--change', progress.change, '--json'], root);
  } catch {
    applyState = null;
  }
  const { findings, blocked } = P.recoverProgress(root, progress, { applyState });
  if (findings.length > 0 || flags.apply) P.saveProgress(root, progress);
  return { findings, blocked, tasks: progress.tasks.map((t) => ({ id: t.id, status: t.status })) };
}

async function cmdBrief(root, id) {
  const progress = mustProgress(root);
  const task = P.getTask(progress, id);
  const apply = openspecJson(['instructions', 'apply', '--change', progress.change, '--json'], root);
  const live = apply.tasks.find((t) => String(t.id) === task.id);
  if (!live) fail('task-not-found', `tasks.md 里已没有任务 ${task.id}；先运行 sync`);
  const tasksMd = readFileSync(live.sourcePath, 'utf8');
  const designPath = path.join(apply.changeDir, 'design.md');
  const designMd = readIfExists(designPath);
  const specDeltas = B.loadSpecDeltas(apply.contextFiles);
  const ctx = {
    runId: progress.runId,
    change: progress.change,
    schemaName: progress.schemaName,
    task: live,
    tasksMd,
    specDeltas,
    designMd,
    globalConstraints: extractGlobalConstraints(designMd),
    projectContext: apply.context ?? null,
  };
  const { content, rel } = B.renderBrief(ctx);
  const file = path.join(P.runsDir(root), progress.runId, `task-${task.id}-brief.md`);
  P.writeFileAtomic(file, content);
  task.brief = path.relative(root, file);
  P.saveProgress(root, progress);
  return { task: task.id, file: task.brief, relatedRequirements: rel.length };
}

async function cmdDecisions(root, sub, pos, flags) {
  if (sub === 'add') {
    const file = D.addDecision(root, {
      id: flags.id ?? fail('usage', 'decisions add 需要 --id'),
      title: flags.title ?? fail('usage', 'decisions add 需要 --title'),
      change: flags.change ?? 'none',
      status: flags.status ?? 'accepted',
      keywords: String(flags.keywords ?? '').split(',').map((s) => s.trim()).filter(Boolean),
      body: flags.body ?? '',
    });
    const { count } = D.writeIndex(root);
    return { file: path.relative(root, file), indexed: count };
  }
  if (sub === 'index') return D.writeIndex(root);
  if (sub === 'lint') {
    const violations = D.lintDecisions(root);
    return { violations, ok: violations.length === 0 };
  }
  if (sub === 'search') {
    const q = pos[0] ?? fail('usage', 'decisions search 需要关键词');
    const hits = D.listDecisions(root).filter((d) => `${d.id} ${d.title} ${d.keywords.join(' ')} ${d.change}`.toLowerCase().includes(q.toLowerCase()));
    return { query: q, hits: hits.map((d) => ({ id: d.id, status: d.status, title: d.title, file: d.file })) };
  }
  if (sub === 'open') {
    mkdirSync(path.join(root, DECISIONS_DIR), { recursive: true });
    mkdirSync(path.join(root, TASKS_DIR), { recursive: true });
    return { ok: true };
  }
  fail('usage', `未知的 decisions 子命令：${sub ?? '(空)'}`);
}

async function cmdTasks(root) {
  const { violations, open } = T.lintTasks(root);
  return { ok: violations.length === 0, violations, open };
}

async function cmdDoctor(root) {
  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok, detail });

  try {
    const top = run('git', ['rev-parse', '--show-toplevel'], root).trim();
    check('git-repo', true, top);
  } catch (e) {
    check('git-repo', false, (e.stderr || e.message).toString().trim());
  }
  const bin = findOpenspec(root);
  try {
    const v = run(bin.cmd, [...bin.prefix, '--version'], root).trim();
    check('openspec-cli', true, `${[bin.cmd, ...bin.prefix].join(' ')} (${v.split('\n')[0]})`);
  } catch {
    check('openspec-cli', false, '未找到 openspec（PATH 或 <root>/bin/openspec.js）；可设 OPENSPEC_BIN');
  }
  try {
    const rootJson = openspecJson(['list', '--json'], root);
    check('openspec-root', !!rootJson?.root, rootJson?.root?.path ?? 'root: null（项目未 init）');
  } catch (e) {
    check('openspec-root', false, e.message);
  }
  // superpowers：项目级 opencode.json 的 plugins 必须含版本锁定的条目（D8 / Q14-A）
  const oc = path.join(root, 'opencode.json');
  const ocText = readIfExists(oc);
  let plugins = [];
  if (ocText) {
    try {
      plugins = JSON.parse(ocText).plugins ?? [];
    } catch {
      check('opencode-json', false, 'opencode.json 不是合法 JSON');
    }
  }
  const sp = plugins.find((p) => /superpowers/.test(String(p)));
  if (!ocText) check('superpowers', false, '缺 opencode.json（Q14-A 要求项目级安装）');
  else if (!sp) check('superpowers', false, 'opencode.json.plugins 未包含 superpowers');
  else if (!/#v?\d+\.\d+\.\d+/.test(String(sp))) check('superpowers', false, `${sp} 未锁定版本`);
  else check('superpowers', true, String(sp));

  for (const [name, dir] of [['decisions', DECISIONS_DIR], ['tasks', TASKS_DIR]]) {
    check(`dir-${name}`, existsSync(path.join(root, dir)), path.join(root, dir));
  }
  // 2-a：git check-ignore 双向检查——该跟踪的没被 ignore、不该跟踪的被 ignore。
  // 用 git 而不是字符串匹配 .gitignore：全局 gitignore / core.excludesFile / .git/info/exclude 同样生效。
  const stable = [
    '.harness/harness.mjs',
    '.harness/lib/brief.mjs',
    '.harness/lib/decisions.mjs',
    '.harness/lib/paths.mjs',
    '.harness/lib/progress.mjs',
    '.harness/lib/tasks.mjs',
    '.harness/decisions/INDEX.md',
    '.harness/tasks/INDEX.md',
    '.agents/skills/grill-me/SKILL.md',
    '.agents/skills/harness-apply/SKILL.md',
    'opencode.json',
  ];
  const runtime = ['.harness/progress.json', '.harness/progress.md', '.harness/runs/x/brief.md', '.harness/.lock/'];
  const ignoreViolations = [];
  for (const p of stable) {
    if (existsSync(path.join(root, p)) && isGitIgnored(root, p) === true) ignoreViolations.push(`${p} 被 git 忽略（应跟踪）`);
  }
  for (const p of runtime) {
    if (isGitIgnored(root, p) === false) ignoreViolations.push(`${p} 未被 git 忽略（运行态应 ignore，否则进 e2e 指纹触发 stale-inputs）`);
  }
  check('gitignore', ignoreViolations.length === 0, ignoreViolations.length === 0 ? 'ok（git check-ignore 双向）' : ignoreViolations.join('；'));
  try {
    loadConfig(root);
    check('config', true, 'ok');
  } catch (e) {
    check('config', false, e.message);
  }
  return { ok: checks.every((c) => c.ok), checks };
}

function mustProgress(root) {
  const progress = P.readProgress(root);
  if (!progress) fail('no-progress', `没有账本（${P.progressJsonPath(root)}）；先运行 init --change <id>`);
  return progress;
}

// ---------------------------------------------------------------------------

async function main() {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    process.stdout.write(HELP);
    return 0;
  }
  // --project / --json 可出现在任意位置，先摘出来。
  const global = {};
  const rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--project') global.project = argv[++i];
    else if (argv[i] === '--json') global.json = true;
    else rest.push(argv[i]);
  }
  const root = resolveProjectRoot(global.project);
  mkdirSync(harnessRoot(root), { recursive: true });

  const [cmd, ...args] = rest;

  // 处理器查找也必须在 try 里：未知命令是 usage 错误，应该走结构化出口（code=usage，--json 时输出 JSON），
  // 而不是带着堆栈落到最外层兜底。
  try {
    return await dispatch(root, cmd, args, global);
  } catch (e) {
    const structured = global.json || ['status', 'recover', 'doctor', 'tasks'].includes(cmd);
    if (structured) {
      process.stderr.write(`${JSON.stringify({ error: { code: e.code ?? 'error', message: e.message } })}\n`);
    } else {
      process.stderr.write(`harness: ${e.code ?? 'error'}: ${e.message}\n`);
    }
    return 1;
  }
}

async function dispatch(root, cmd, args, global) {
  let handler;
  let sub = null;
  if (cmd === 'task') {
    sub = args.shift();
    handler = { start: cmdTaskStart, review: cmdTaskReview, complete: cmdTaskComplete, block: cmdTaskBlock, confirm: cmdTaskConfirm }[sub];
    if (!handler) fail('usage', `未知的 task 子命令：${sub ?? '(空)'}`);
  } else {
    handler = {
      init: cmdInit,
      sync: () => cmdSync(root),
      note: cmdNote,
      status: () => cmdStatus(root),
      recover: cmdRecover,
      brief: cmdBrief,
      decisions: cmdDecisions,
      tasks: () => cmdTasks(root),
      doctor: () => cmdDoctor(root),
    }[cmd];
    if (!handler) fail('usage', `未知命令：${cmd}。运行 --help 查看全部。`);
  }

  const { pos, flags } = parse(args);
  if (global.json) flags.json = true;
  const result = await P.withLock(root, async () => {
    if (cmd === 'task') {
      const id = pos[0] ?? fail('usage', `task ${sub} 需要 <id>`);
      return handler(root, id, flags);
    }
    if (cmd === 'decisions') {
      const dsub = pos.shift();
      return cmdDecisions(root, dsub, pos, flags);
    }
    if (cmd === 'note') return cmdNote(root, pos[0], flags);
    if (cmd === 'brief') return cmdBrief(root, pos[0] ?? fail('usage', 'brief 需要 <id>'));
    return handler(root, flags);
  });
  if (result !== undefined) {
    if (global.json || ['status', 'recover', 'doctor', 'tasks'].includes(cmd) || cmd === 'decisions') {
      process.stdout.write(`${JSON.stringify(result ?? null, null, 2)}\n`);
    } else {
      process.stdout.write(`${JSON.stringify(result)}\n`);
    }
  }
  if (result && result.ok === false) return 1;
  if (result && result.violations && result.violations.length > 0) return 1;
  return 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().then(
    (code) => {
      process.exitCode = code;
    },
    (e) => {
      process.stderr.write(`harness: ${e.stack ?? e}\n`);
      process.exitCode = 1;
    },
  );
}
