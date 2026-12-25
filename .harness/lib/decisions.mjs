// decisions — .harness/decisions/ 的读写与 INDEX 生成（决策 D4 / D7 / Q13）。
//
// 收录范围（Q13）：只收 ① 跨 change 的工程决策 ② 被否决的备选方案及理由。
// 单个 change 内部的决策留在该 change 的 design.md，不进这里。
// 一个文件 = 一条可独立回退的决策。INDEX.md 只放时间线 + 一行摘要 + 关键词，不放正文（D7）。
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DECISIONS_DIR, PROPOSALS_DIR, today } from './paths.mjs';

export const INDEX_FILE = 'INDEX.md';
export const DECISION_STATUSES = Object.freeze(['accepted', 'rejected']);
// 提案（Round 4 1-a）：未拍板 = proposed；已拍板 = accepted | rejected，且必须回链到对应 decision。
export const PROPOSAL_STATUSES = Object.freeze(['proposed', 'accepted', 'rejected']);
export const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export class DecisionError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** 极简 frontmatter 解析：仅支持 `key: value` 与 `key: [a, b]`，足够 decisions 用且零依赖。 */
export function parseFrontmatter(text) {
  const m = text.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return null;
  const fm = {};
  for (const raw of m[1].split(/\r?\n/)) {
    const kv = raw.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    const v = kv[2].trim();
    fm[kv[1]] = v.startsWith('[') && v.endsWith(']') ? v.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean) : v;
  }
  return { fm, body: m[2] };
}

function yamlScalar(v) {
  if (Array.isArray(v)) return `[${v.join(', ')}]`;
  return String(v);
}

function decisionsDir(root) {
  return path.join(root, DECISIONS_DIR);
}
export function indexPath(root) {
  return path.join(decisionsDir(root), INDEX_FILE);
}

/**
 * 读取全部决策文件（不含 INDEX.md），返回 [{ file, id, date, change, status, title, keywords, summary, body }]。
 * summary 取正文第一个非空行（去掉 Markdown 标题符号）。
 */
export function listDecisions(root) {
  const dir = decisionsDir(root);
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.md') && n !== INDEX_FILE).sort()) {
    const text = readFileSync(path.join(dir, name), 'utf8');
    const parsed = parseFrontmatter(text);
    if (!parsed) throw new DecisionError('decision-invalid', `${name}: 缺 frontmatter`);
    const fm = parsed.fm;
    const summaryLine = parsed.body
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('#'));
    out.push({
      file: name,
      id: typeof fm.id === 'string' ? fm.id : '',
      date: typeof fm.date === 'string' ? fm.date : '',
      change: typeof fm.change === 'string' ? fm.change : '',
      status: typeof fm.status === 'string' ? fm.status : '',
      title: typeof fm.title === 'string' ? fm.title : '',
      keywords: Array.isArray(fm.keywords) ? fm.keywords : [],
      summary: summaryLine ?? '',
      body: parsed.body,
    });
  }
  return out;
}

/** 校验单条决策文件；返回问题列表（空 = 合法）。 */
export function validateDecision(d) {
  const problems = [];
  if (!ID_PATTERN.test(d.id)) problems.push('id 须为 kebab-case');
  if (d.file !== `${d.id || '?'}.md`) problems.push(`文件名须为 <id>.md（id=${d.id}）`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) problems.push('date 须为 YYYY-MM-DD');
  if (!DECISION_STATUSES.includes(d.status)) problems.push(`status 须为 ${DECISION_STATUSES.join('|')}`);
  if (!d.title) problems.push('title 必填');
  if (!d.change) problems.push('change 必填（回链到所属 change；无所属 change 的跨 change 决策写 none）');
  if (d.status === 'rejected' && !d.body.trim()) problems.push('被否决方案必须写明否决理由');
  if (d.keywords.length === 0) problems.push('keywords 至少一个');
  return problems;
}

/**
 * 新建决策文件（不覆盖）。返回写入路径。
 * 模板极简：frontmatter + 一行决策 + 理由/后果 + （rejected 时）否决理由。
 */
export function addDecision(root, { id, title, change, status = 'accepted', keywords = [], body, date = today() }) {
  // fail-closed：先在内存里组好整条记录并跑完整套校验，任何一条不过就不落盘。
  // 否则一个非法文件会让随后的 index / lint 全部卡死（已踩过：rejected 缺理由时文件已写入）。
  const kw = (Array.isArray(keywords) ? keywords : [keywords]).flatMap((k) => String(k).split(',')).map((s) => s.trim()).filter(Boolean);
  const draft = {
    file: `${id}.md`,
    id,
    date,
    change: change ?? 'none',
    status,
    title: title ?? '',
    keywords: kw,
    summary: '',
    body: String(body ?? '').trim(),
  };
  const problems = validateDecision(draft);
  if (existsSync(path.join(decisionsDir(root), draft.file))) problems.unshift(`已存在 ${path.join(decisionsDir(root), draft.file)}`);
  if (problems.length > 0) {
    const first = problems[0];
    // 保留两种稳定错误码：重复 → decision-exists（调用方可能据此跳过）；其余 → decision-invalid。
    throw new DecisionError(first.startsWith('已存在') ? 'decision-exists' : 'decision-invalid', `${draft.file}: ${problems.join('；')}`);
  }
  const file = path.join(decisionsDir(root), draft.file);
  const fm = ['---', `id: ${id}`, `date: ${draft.date}`, `change: ${draft.change}`, `status: ${status}`, `title: ${draft.title}`, `keywords: ${yamlScalar(kw)}`, '---', ''].join('\n');
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${fm}${draft.body}\n`);
  return file;
}

function escapeCell(s) {
  return String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

/**
 * 生成 INDEX.md：时间线（新→旧）+ 每文件一行摘要与关键词。无正文块（D7）。
 * 格式固定，lint 用同一函数重算比对，避免两套解析漂移。
 * 同一天多条时：accepted 在前、rejected 在后，再按 id——否则两类会按字母交错，时间线读不出「决定了什么 / 否决了什么」。
 */
export function renderIndex(decisions) {
  const rank = { accepted: 0, rejected: 1 };
  const sorted = [...decisions].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    const ra = rank[a.status] ?? 9;
    const rb = rank[b.status] ?? 9;
    if (ra !== rb) return ra - rb;
    return a.id < b.id ? -1 : 1;
  });
  const L = [];
  L.push('# Decisions', '');
  L.push('> 由 `harness.mjs decisions index` 生成，请勿手改。正文见各文件；本索引只做时间线 + 摘要 + 关键词。');
  L.push('> 收录范围：跨 change 的工程决策、被否决的备选方案。change 内部决策留在其 design.md。', '');
  L.push('## Timeline', '');
  L.push('| date | id | status | change | title | keywords |');
  L.push('| --- | --- | --- | --- | --- | --- |');
  for (const d of sorted) {
    L.push(`| ${d.date} | [${d.id}](${d.file}) | ${d.status} | ${escapeCell(d.change)} | ${escapeCell(d.title)} | ${d.keywords.map((k) => `\`${k}\``).join(' ')} |`);
  }
  L.push('');
  L.push('## Summaries', '');
  for (const d of sorted) {
    L.push(`- **${d.id}** (${d.status}, ${d.date}) — ${d.summary || d.title}`);
  }
  L.push('');
  L.push('## How to search', '');
  L.push('> 「按目的选目录」的完整表与检索步骤只放仓库根 `AGENTS.md`（按目的选目录一节），不在此复制（Round 4 4-b）。');
  L.push('> 本目录内：按 keywords 列 grep，例如 `grep -l "ledger" .harness/decisions/*.md`。');
  L.push('');
  return L.join('\n');
}

/** 重算 INDEX 并写回；返回 { written, count }。 */
export function writeIndex(root) {
  const decisions = listDecisions(root);
  for (const d of decisions) {
    const problems = validateDecision(d);
    if (problems.length > 0) throw new DecisionError('decision-invalid', `${d.file}: ${problems.join('；')}`);
  }
  const target = indexPath(root);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, renderIndex(decisions));
  return { written: target, count: decisions.length };
}

/**
 * 校验 proposals 目录（Round 4 1-a）：每个提案必须有合法 status frontmatter；
 * 已拍板（accepted|rejected）的提案必须在正文里回链到至少一个存在的 decision 文件。
 * 无 proposals 目录时返回空（proposals 是仓库资产，不是安装产物）。
 */
export function lintProposals(root) {
  const dir = path.join(root, PROPOSALS_DIR);
  if (!existsSync(dir)) return [];
  const violations = [];
  let ids;
  try {
    ids = new Set(listDecisions(root).map((d) => d.id));
  } catch (e) {
    return [`proposals: 无法读取 decisions（${e.message}）`];
  }
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.md')).sort()) {
    const text = readFileSync(path.join(dir, name), 'utf8');
    const parsed = parseFrontmatter(text);
    if (!parsed) {
      violations.push(`proposals/${name}: 缺 frontmatter（须含 status: ${PROPOSAL_STATUSES.join('|')}）`);
      continue;
    }
    const status = parsed.fm.status;
    if (!PROPOSAL_STATUSES.includes(status)) {
      violations.push(`proposals/${name}: status 须为 ${PROPOSAL_STATUSES.join('|')}（当前 ${JSON.stringify(status)}）`);
      continue;
    }
    if (status === 'proposed') continue;
    const links = [...parsed.body.matchAll(/\]\(([^)]*decisions\/([a-z0-9-]+)\.md)\)/g)].map((m) => m[2]);
    if (links.length === 0) {
      violations.push(`proposals/${name}: status=${status} 但正文没有回链到任何 decision（.harness/decisions/<id>.md）`);
      continue;
    }
    for (const id of links) {
      if (!ids.has(id)) violations.push(`proposals/${name}: 回链的 decision 不存在（${id}.md）`);
    }
  }
  return violations;
}

/** lint：校验所有决策文件 + INDEX 是否与重算结果一致（换行归一：Windows autocrlf 会把检出文件变成 CRLF），并校验 proposals（1-a）。返回违规列表。 */
export function lintDecisions(root) {
  const violations = [];
  let decisions;
  try {
    decisions = listDecisions(root);
  } catch (e) {
    return [`decisions: ${e.message}`];
  }
  const seen = new Set();
  for (const d of decisions) {
    for (const p of validateDecision(d)) violations.push(`${d.file}: ${p}`);
    if (seen.has(d.id)) violations.push(`${d.file}: id 重复（${d.id}）`);
    seen.add(d.id);
  }
  const idx = indexPath(root);
  if (!existsSync(idx)) {
    violations.push(`decisions/${INDEX_FILE}: 缺索引，运行 node .harness/harness.mjs decisions index 生成`);
  } else if (readFileSync(idx, 'utf8').replace(/\r\n/g, '\n') !== renderIndex(decisions)) {
    violations.push(`decisions/${INDEX_FILE}: 与决策文件不一致，运行 node .harness/harness.mjs decisions index 重新生成`);
  }
  try {
    violations.push(...lintProposals(root));
  } catch (e) {
    violations.push(`proposals: ${e.message}`);
  }
  return violations;
}
