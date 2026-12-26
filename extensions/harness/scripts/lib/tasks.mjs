// tasks — .harness/tasks 待办池（决策 D9）。
//
// 两层任务，不要混：
//   - .harness/tasks/            跨 change 的持久待办池（原 issue/ 迁移而来）；frontmatter + INDEX.md 双向一致。
//   - openspec/changes/*/tasks.md change 内的实施清单；由 OpenSpec 管理，本模块不碰。
// 迁移自 scripts/todo-lint.mjs 的规则（已验证），只换目录与状态语义。
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { TASKS_DIR } from './paths.mjs';

export const INDEX_FILE = 'INDEX.md';
export const STATUSES = Object.freeze(['todo', 'doing', 'done', 'blocked']);
const STATUS_SET = new Set(STATUSES);

export function parseFrontmatter(text) {
  const m = text.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return undefined;
  const fm = new Map();
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) fm.set(kv[1], kv[2].trim());
  }
  return { fm, body: m[2] };
}

function parseIndex(text) {
  const rows = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) continue;
    if (!line.startsWith('|') || !line.endsWith('|')) throw new Error(`无法解析的 INDEX 行 "${line}"`);
    const cols = line.slice(1, -1).split('|').map((c) => c.trim());
    if (cols.length !== 4) throw new Error(`INDEX 行应为 4 列，实为 ${cols.length} "${line}"`);
    if (cols[0] === 'id' || cols[0].startsWith('-')) continue; // 表头 / 分隔行
    rows.push({ id: cols[0], title: cols[1], status: cols[2], summary: cols[3] });
  }
  return rows;
}

export function tasksDir(root) {
  return path.join(root, TASKS_DIR);
}
export function indexPath(root) {
  return path.join(tasksDir(root), INDEX_FILE);
}

/** 列出待办（不含 INDEX.md），解析失败会抛。 */
export function listTasks(root) {
  const dir = tasksDir(root);
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.md') && n !== INDEX_FILE).sort()) {
    const text = readFileSync(path.join(dir, name), 'utf8');
    const parsed = parseFrontmatter(text);
    if (!parsed) throw new Error(`${name}: 缺 frontmatter`);
    out.push({ name, fm: parsed.fm, body: parsed.body });
  }
  return out;
}

/**
 * 校验 .harness/tasks/ 与 INDEX.md 双向一致。返回 { violations, open }；open = 状态≠done 的条目（供开工前列给用户）。
 */
export function lintTasks(root) {
  const violations = [];
  const dir = tasksDir(root);
  if (!existsSync(dir)) return { violations, open: [] };

  const files = new Map();
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.md') && n !== INDEX_FILE).sort()) {
    try {
      const parsed = parseFrontmatter(readFileSync(path.join(dir, name), 'utf8'));
      if (!parsed) {
        violations.push(`${name}: 缺 frontmatter`);
        continue;
      }
      const id = parsed.fm.get('id');
      if (name !== `${id}.md`) violations.push(`${name}: 文件名与 id 不符（id=${id}）`);
      if (!STATUS_SET.has(parsed.fm.get('status'))) violations.push(`${name}: 状态不在四态（${parsed.fm.get('status')}）`);
      const summary = parsed.fm.get('summary') ?? '';
      if (summary.includes('|') || summary.includes('\n')) violations.push(`${name}: summary 含 | 或换行（破坏 INDEX 解析）`);
      files.set(id, { name, fm: parsed.fm });
    } catch (e) {
      violations.push(`${name}: 读取失败（${e.message}）`);
    }
  }

  let rows = [];
  const idx = indexPath(root);
  if (existsSync(idx)) {
    try {
      rows = parseIndex(readFileSync(idx, 'utf8'));
    } catch (e) {
      violations.push(`INDEX.md: ${e.message}`);
    }
  } else {
    violations.push(`tasks/${INDEX_FILE}: 缺索引`);
  }
  const rowById = new Map();
  for (const row of rows) {
    if (rowById.has(row.id)) violations.push(`INDEX.md: ${row.id} 重复出现`);
    rowById.set(row.id, row);
  }
  for (const [id, f] of files) if (!rowById.has(id)) violations.push(`${f.name}: INDEX 缺对应行（${id}）`);
  for (const [id] of rowById) if (!files.has(id)) violations.push(`INDEX.md: ${id} 无对应文件`);
  for (const [id, f] of files) {
    const row = rowById.get(id);
    if (!row) continue;
    if (row.title !== (f.fm.get('title') ?? '') || row.status !== (f.fm.get('status') ?? '') || row.summary !== (f.fm.get('summary') ?? '')) {
      violations.push(`${f.name}: INDEX 行与文件 frontmatter 不一致（${id}）`);
    }
  }

  const open = [...files.values()]
    .filter((f) => f.fm.get('status') !== 'done')
    .map((f) => ({ id: f.fm.get('id'), title: f.fm.get('title'), status: f.fm.get('status'), summary: f.fm.get('summary') }));
  return { violations, open };
}
