#!/usr/bin/env node
/**
 * install.mjs — harness 扩展安装器（交付面，决策 D1）。
 *
 * 用法：node extensions/harness/scripts/install.mjs --project <root> [--superpowers-version vX.Y.Z]
 *
 * 一次性完成四件落位（对齐 tdd-e2e / experience-loop 的 install 先例：fail-closed、幂等、
 * 已安装副本入 git）：
 *   1. scripts/ → <root>/.harness/（harness.mjs + lib/；install.mjs 自身不落位）
 *   2. skills/ → <root>/.agents/skills/{grill-me,harness-apply}/（内容一致 → 跳过）
 *   3. .gitignore 追加 .harness 运行态规则（progress.json / progress.md / runs/ / .lock）
 *   4. opencode.json：确保 plugins 含版本锁定的 superpowers（Q14-A：项目级、无降级回退）
 *
 * 不碰：openspec/config.yaml、CI 工作流、experience-store（Round 4 提案另行拍板）。
 * fail-closed：源目录缺任一文件 → 报错明确、exit 1、不写任何文件。
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const extRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const RUNTIME_FILES = ['harness.mjs', 'lib/brief.mjs', 'lib/decisions.mjs', 'lib/paths.mjs', 'lib/progress.mjs', 'lib/tasks.mjs'];
const SKILLS = ['grill-me', 'harness-apply'];
const DEFAULT_SUPERPOWERS = 'v7.1.0';
const SUPERPOWERS_REPO = 'https://github.com/obra/superpowers.git';

/** .harness 运行态：本机断点恢复用，必须 git-ignore（否则进 e2e 指纹触发 stale-inputs）。 */
const GITIGNORE_BLOCK = [
  '',
  '# .harness runtime (ledger, run artifacts, lock) — managed by extensions/harness/scripts/install.mjs',
  '.harness/progress.json',
  '.harness/progress.md',
  '.harness/runs/',
  '.harness/.lock/',
  '',
];

function parseArgs(argv) {
  const out = { project: undefined, superpowersVersion: DEFAULT_SUPERPOWERS, check: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--project') {
      out.project = argv[++i];
      if (out.project === undefined) usage('--project 需要一个值');
    } else if (a === '--superpowers-version') {
      out.superpowersVersion = argv[++i];
      if (out.superpowersVersion === undefined) usage('--superpowers-version 需要一个值');
    } else if (a === '--check') {
      out.check = true;
    } else {
      usage(`未知参数 ${a}`);
    }
  }
  return out;
}

function usage(msg) {
  console.error(`install: ${msg}`);
  console.error('用法：node extensions/harness/scripts/install.mjs --project <root> [--superpowers-version vX.Y.Z] [--check]');
  process.exit(2);
}

async function exists(p) {
  try {
    await fs.stat(p);
    return true;
  } catch {
    return false;
  }
}

async function listFiles(dir, prefix = '') {
  const out = new Map();
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory()) {
      for (const [k, v] of await listFiles(path.join(dir, e.name), rel)) out.set(k, v);
    } else {
      out.set(rel, path.join(dir, e.name));
    }
  }
  return out;
}

async function dirEquals(a, b) {
  if (!(await exists(b))) return false;
  const fa = await listFiles(a);
  const fb = await listFiles(b);
  if (fa.size !== fb.size) return false;
  for (const [rel, pa] of fa) {
    const pb = fb.get(rel);
    if (pb === undefined) return false;
    if ((await fs.readFile(pa, 'utf-8')) !== (await fs.readFile(pb, 'utf-8'))) return false;
  }
  return true;
}

async function copyDir(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  for (const [rel, pa] of await listFiles(src)) {
    const pb = path.join(dest, rel);
    await fs.mkdir(path.dirname(pb), { recursive: true });
    await fs.copyFile(pa, pb);
  }
}

function normalizeVersion(v) {
  const m = String(v).match(/^v?(\d+\.\d+\.\d+)$/);
  if (!m) usage(`--superpowers-version 须为 vX.Y.Z（当前 ${v}）`);
  return `v${m[1]}`;
}

/** 读 opencode.json（缺失 → {}；存在但非法 JSON → null，调用方报错而不是覆盖）。 */
async function readOpenCode(file) {
  if (!(await exists(file))) return {};
  try {
    const parsed = JSON.parse(await fs.readFile(file, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function superpowersRef(version) {
  return `superpowers@git+${SUPERPOWERS_REPO}#${version}`;
}

function planOpenCode(current, version) {
  const plugins = Array.isArray(current.plugins) ? [...current.plugins] : [];
  const ref = superpowersRef(version);
  const idx = plugins.findIndex((p) => /^superpowers(@|$)/.test(String(p)));
  const action = idx === -1 ? 'add' : plugins[idx] === ref ? 'keep' : 'pin';
  if (action === 'add') plugins.push(ref);
  else if (action === 'pin') plugins[idx] = ref;
  return { next: { ...current, plugins }, action, previous: idx === -1 ? null : plugins[idx] };
}

async function main() {
  const opt = parseArgs(process.argv.slice(2));
  const root = path.resolve(opt.project ?? process.cwd());
  const version = normalizeVersion(opt.superpowersVersion);
  const plan = [];
  const problems = [];

  // ---- 源守卫（fail-closed）：缺任一文件就什么都不写 ----
  const scriptsSrc = path.join(extRoot, 'scripts');
  const skillsSrc = path.join(extRoot, 'skills');
  const missing = [];
  for (const f of RUNTIME_FILES) if (!(await exists(path.join(scriptsSrc, f)))) missing.push(`scripts/${f}`);
  for (const s of SKILLS) if (!(await exists(path.join(skillsSrc, s, 'SKILL.md')))) missing.push(`skills/${s}/SKILL.md`);
  if (missing.length > 0) {
    console.error(`install: 源目录缺失（扩展包不完整）：\n  ${missing.join('\n  ')}`);
    process.exit(1);
  }

  // ---- 1. 运行时脚本 → .harness/ ----
  const harnessDest = path.join(root, '.harness');
  for (const f of RUNTIME_FILES) {
    const dest = path.join(harnessDest, f);
    const src = path.join(scriptsSrc, f);
    const same = (await exists(dest)) && (await fs.readFile(src, 'utf-8')) === (await fs.readFile(dest, 'utf-8'));
    plan.push({ do: same ? 'skip' : 'write', what: path.relative(root, dest) });
  }

  // ---- 2. skills → .agents/skills/ ----
  const agentsSkills = path.join(root, '.agents', 'skills');
  for (const s of SKILLS) {
    const dest = path.join(agentsSkills, s);
    const same = await dirEquals(path.join(skillsSrc, s), dest);
    plan.push({ do: same ? 'skip' : 'write', what: path.relative(root, dest) });
  }

  // ---- 3. .gitignore ----
  const giFile = path.join(root, '.gitignore');
  const gi = (await exists(giFile)) ? await fs.readFile(giFile, 'utf8') : '';
  const rules = GITIGNORE_BLOCK.filter((l) => l.trim() && !l.startsWith('#'));
  const missingRules = rules.filter((r) => !gi.split(/\r?\n/).map((l) => l.trim()).includes(r));
  if (missingRules.length > 0) plan.push({ do: 'append', what: '.gitignore', detail: missingRules.join(' ') });
  // opencode.json 若仍被 ignore，与 Q14-A 冲突（项目级安装必须入 git）——只报告，不自动删别人的规则。
  const ocIgnored = gi.split(/\r?\n/).map((l) => l.trim()).includes('opencode.json');

  // ---- 4. opencode.json ----
  const ocFile = path.join(root, 'opencode.json');
  let ocNext = null; // 仅在真的要写时非 null
  const current = await readOpenCode(ocFile);
  if (current === null) {
    problems.push(`opencode.json 不是合法 JSON（或顶层不是对象）：请手工修复后重跑；install 不会覆盖它`);
  } else {
    const oc = planOpenCode(current, version);
    plan.push({
      do: oc.action === 'keep' ? 'skip' : 'write',
      what: 'opencode.json',
      detail: oc.action === 'add' ? `plugins += ${superpowersRef(version)}` : oc.action === 'pin' ? `plugins: ${oc.previous} → ${superpowersRef(version)}` : '',
    });
    if (ocIgnored) problems.push('.gitignore 里有 `opencode.json`：项目级安装要求它入 git（Q14-A），请删除该行');
    if (!opt.check && oc.action !== 'keep') ocNext = oc.next;
  }

  if (problems.length > 0) {
    for (const p of problems) console.error(`install: ${p}`);
    process.exit(1);
  }

  // ---- 报告 / 应用 ----
  for (const p of plan) console.log(`${p.do.padEnd(6)} ${p.what}${p.detail ? `  (${p.detail})` : ''}`);
  if (opt.check) {
    const dirty = plan.some((p) => p.do !== 'skip');
    console.log(dirty ? 'check: 需要安装/更新' : 'check: 已是最新');
    process.exit(dirty ? 1 : 0);
  }

  // 只应用真正要动的条目。skip 的条目不碰——否则「幂等」只是碰巧写回了相同内容，
  // 而依赖额外数据的条目（opencode.json）会被写成 "undefined"。
  for (const p of plan) {
    if (p.do === 'skip') continue;
    const dest = path.join(root, p.what);
    if (p.what === '.gitignore') {
      const block = ['', '# .harness runtime (ledger, run artifacts, lock) — managed by extensions/harness/scripts/install.mjs', ...p.detail.split(' ').map((r) => r), ''];
      await fs.appendFile(giFile, `${gi.endsWith('\n') || gi === '' ? '' : '\n'}${block.join('\n')}`);
      continue;
    }
    if (p.what === 'opencode.json') {
      if (!ocNext) throw new Error('内部错误：计划写 opencode.json 但没有目标内容');
      await fs.writeFile(ocFile, `${JSON.stringify(ocNext, null, 2)}\n`);
      continue;
    }
    const isSkill = p.what.startsWith(path.join('.agents', 'skills'));
    const src = isSkill ? path.join(skillsSrc, path.basename(dest)) : path.join(scriptsSrc, path.relative(harnessDest, dest));
    if (isSkill) await copyDir(src, dest);
    else {
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.copyFile(src, dest);
    }
  }
  console.log('\n下一步：');
  console.log('  node .harness/harness.mjs doctor --json     # 全部 ok 才算装好（superpowers 锁定版本、openspec CLI、目录布局）');
  console.log('  node .harness/harness.mjs decisions index    # 首次生成 decisions/INDEX.md');
  console.log('  node .harness/harness.mjs tasks lint         # 校验待办池与 INDEX 一致');
}

// 入口保护：作为 CLI 直接执行时才跑 main；被测试 import 时只导出纯函数。
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`install: ${e.stack ?? e}`);
    process.exit(1);
  });
}

export { planOpenCode, superpowersRef, normalizeVersion, GITIGNORE_BLOCK, RUNTIME_FILES, SKILLS, DEFAULT_SUPERPOWERS };
