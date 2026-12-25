// paths — .harness 目录布局的唯一事实源（零运行时依赖）。
//
// 锚点纪律（决策 D10）：`.harness/` 永远锚定「代码工程仓根」（git rev-parse --show-toplevel，
// 在 worktree 里就是该 worktree 的根），不跟 OpenSpec 的 store 走。定位 `openspec/` 用 CLI
// 返回的 root.path / planningHome.root；定位 `.harness/` 一律用代码工程根或显式 --project。
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

export const HARNESS_DIR = '.harness';

// 稳定资产：随 git 跟踪，跨会话/跨分支合并收敛。
export const DECISIONS_DIR = path.join(HARNESS_DIR, 'decisions');
export const TASKS_DIR = path.join(HARNESS_DIR, 'tasks');
export const CONFIG_FILE = path.join(HARNESS_DIR, 'config.json');
// 提案（Round 4）：不是决议，不进 decisions/；已拍板的加 status frontmatter 并回链 decision（1-a）。
export const PROPOSALS_DIR = path.join(HARNESS_DIR, 'proposals');

// 运行态：默认 git-ignore，本机断点恢复用。
export const PROGRESS_JSON = path.join(HARNESS_DIR, 'progress.json');
export const PROGRESS_MD = path.join(HARNESS_DIR, 'progress.md');
export const RUNS_DIR = path.join(HARNESS_DIR, 'runs');
export const LOCK_FILE = path.join(HARNESS_DIR, '.lock');

export const DEFAULT_CONFIG = Object.freeze({
  version: 1,
  // SDD 可选加速器用；未配置时角色模型由宿主默认决定。
  agents: {
    roles: {
      implementer: { model: null },
      reviewer: { model: null },
      fixer: { model: null },
      finalReviewer: { model: null },
    },
  },
  orchestration: {
    maxFixRounds: 3,
    parallel: false,
    maxParallel: 2,
    worktrees: true,
  },
  decisions: {
    dir: DECISIONS_DIR,
    indexFile: path.join(DECISIONS_DIR, 'INDEX.md'),
    timelineOrder: 'desc',
  },
});

/** 解析代码工程仓根：显式 --project 优先；否则 git 仓根；再否则 cwd。 */
export function resolveProjectRoot(explicit) {
  if (explicit) return path.resolve(explicit);
  try {
    const out = execFileSync('git', ['rev-parse', '--show-toplevel'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out.trim();
  } catch {
    return process.cwd();
  }
}

export function harnessRoot(projectRoot) {
  return path.join(projectRoot, HARNESS_DIR);
}

/** 读取 .harness/config.json；缺失 → 默认；损坏 → 抛错（调用方决定是否 .bak）。 */
export function loadConfig(projectRoot) {
  const file = path.join(projectRoot, CONFIG_FILE);
  let raw;
  try {
    raw = readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return structuredClone(DEFAULT_CONFIG);
    throw err;
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const e = new Error(`config-corrupt: ${file} 不是合法 JSON（${err.message}）`);
    e.code = 'config-corrupt';
    throw e;
  }
  return mergeConfig(parsed, file);
}

/** 浅合并默认值，并校验固定常量（decisions.dir 不可改）。 */
export function mergeConfig(parsed, file = CONFIG_FILE) {
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw Object.assign(new Error(`config-corrupt: ${file} 顶层必须是对象`), { code: 'config-corrupt' });
  }
  const cfg = structuredClone(DEFAULT_CONFIG);
  for (const key of ['agents', 'orchestration', 'decisions']) {
    if (parsed[key] && typeof parsed[key] === 'object' && !Array.isArray(parsed[key])) {
      cfg[key] = { ...cfg[key], ...parsed[key] };
    }
  }
  if (parsed.agents?.roles && typeof parsed.agents.roles === 'object') {
    for (const role of Object.keys(cfg.agents.roles)) {
      if (parsed.agents.roles[role] && typeof parsed.agents.roles[role] === 'object') {
        cfg.agents.roles[role] = { ...cfg.agents.roles[role], ...parsed.agents.roles[role] };
      }
    }
  }
  const d = cfg.decisions;
  if (path.normalize(d.dir) !== path.normalize(DECISIONS_DIR)) {
    throw Object.assign(
      new Error(`config-invalid: decisions.dir 固定为 ${DECISIONS_DIR}（决策 D4），当前为 ${d.dir}`),
      { code: 'config-invalid' },
    );
  }
  if (path.normalize(d.indexFile) !== path.normalize(path.join(DECISIONS_DIR, 'INDEX.md'))) {
    throw Object.assign(
      new Error(`config-invalid: decisions.indexFile 固定为 ${path.join(DECISIONS_DIR, 'INDEX.md')}，当前为 ${d.indexFile}`),
      { code: 'config-invalid' },
    );
  }
  if (d.timelineOrder !== 'desc') {
    throw Object.assign(new Error(`config-invalid: decisions.timelineOrder 只支持 desc（决策 D7）`), { code: 'config-invalid' });
  }
  const m = cfg.orchestration;
  if (!Number.isInteger(m.maxFixRounds) || m.maxFixRounds < 0) {
    throw Object.assign(new Error(`config-invalid: orchestration.maxFixRounds 必须是非负整数`), { code: 'config-invalid' });
  }
  if (!Number.isInteger(m.maxParallel) || m.maxParallel < 1) {
    throw Object.assign(new Error(`config-invalid: orchestration.maxParallel 必须是 ≥1 的整数`), { code: 'config-invalid' });
  }
  if (typeof m.parallel !== 'boolean' || typeof m.worktrees !== 'boolean') {
    throw Object.assign(new Error(`config-invalid: orchestration.parallel / worktrees 必须是布尔值`), { code: 'config-invalid' });
  }
  return cfg;
}

export const nowIso = () => new Date().toISOString();
export const today = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
