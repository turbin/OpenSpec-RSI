// brief — 把 OpenSpec 的 apply 上下文转成单任务派发简报（决策 Q15-A）。
//
// 不复用 superpowers 的 task-brief：它按 `## Task N:` 标题切分计划，而 OpenSpec 的
// tasks.md 是 `- [ ] N.M 描述` 复选框列表（没有 Task 标题），对 OpenSpec 计划只会报
// `no task headings found` 退出 3。本模块直接读 `openspec instructions apply --json` 的
// tasks[]（id / line / sourcePath），是权威数据的直读，不是模板猜测。
//
// 简报四段：① 任务原文（整组标题 + 该行）② 相关 spec scenario ③ design 决策摘录 ④ 全局约束。
// 输出：.harness/runs/<run-id>/task-<N>-brief.md。Step 级复选框只允许在这里，绝不进 tasks.md。
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { HarnessError, runsDir, writeFileAtomic } from './progress.mjs';

export class BriefError extends HarnessError {}

/** 从 tasks.md 抽出某任务的「分组标题 + 任务行原文」。 */
export function extractTaskBlock(tasksMd, task) {
  const lines = tasksMd.split(/\r?\n/);
  const idx = task.line - 1;
  if (idx < 0 || idx >= lines.length || !/^\s*- \[[ xX]\]/.test(lines[idx])) {
    throw new BriefError('brief-task-line', `tasks.md 第 ${task.line} 行不是任务行（账本与文件漂移？）`);
  }
  // 向上找最近的 `## ` 分组标题
  let heading = null;
  for (let i = idx - 1; i >= 0; i -= 1) {
    const h = lines[i].match(/^## (.+)$/);
    if (h) {
      heading = h[1].trim();
      break;
    }
  }
  return { heading, line: lines[idx] };
}

/**
 * 解析 spec delta：返回 [{ requirement, scenarios: [{ name, body }] }]。
 * 只认 OpenSpec 的 `### Requirement:` / `#### Scenario:` 结构；其它内容忽略。
 */
export function parseSpecDelta(text) {
  const out = [];
  let req = null;
  let sc = null;
  for (const raw of text.split(/\r?\n/)) {
    const r = raw.match(/^### Requirement: (.+)$/);
    if (r) {
      req = { requirement: r[1].trim(), scenarios: [] };
      out.push(req);
      sc = null;
      continue;
    }
    const s = raw.match(/^#### Scenario: (.+)$/);
    if (s && req) {
      sc = { name: s[1].trim(), body: [] };
      req.scenarios.push(sc);
      continue;
    }
    if (/^#{1,3} /.test(raw)) {
      sc = null; // 进入其它区块
      continue;
    }
    if (sc) sc.body.push(raw);
  }
  for (const r of out) for (const s of r.scenarios) s.body = s.body.join('\n').trim();
  return out;
}

/** 停用词：任务文本里高频但无区分度的词，不参与相关性判定。 */
const STOP = new Set(
  'this,that,with,from,into,when,then,shall,should,must,also,have,been,were,will,each,other,their,there,these,those,than,them,only,over,such,some,more,most,about,after,before,using,used,test,tests,task,tasks,update,updates,add,the,and,for,not,are,all,any,its,via,per,new,existing,ensure,verify,include,focused,unit,documentation,docs,document,implement,create,write,support,them,they,have,has,had,your,that,which,where,while,make,makes,made,keep,keeps'.split(','),
);

/** 任务文本 → 检索 token 权重：反引号标识符 / kebab-case / 路径片段 = 3；普通词（≥4 字符，非停用词）= 1。 */
export function taskTokens(taskText) {
  const weights = new Map();
  const add = (t, w) => {
    const k = t.toLowerCase();
    if (!k || k.length < 2) return;
    weights.set(k, Math.max(weights.get(k) ?? 0, w));
  };
  for (const m of taskText.matchAll(/`([^`]+)`/g)) add(m[1], 3);
  for (const m of taskText.matchAll(/\b[a-z]+(?:-[a-z]+)+\b/g)) add(m[0], 3);
  for (const m of taskText.matchAll(/\b[\w.-]+\/[\w./-]+\b/g)) add(m[0], 3);
  for (const m of taskText.matchAll(/[A-Za-z][a-z]{3,}/g)) {
    if (!STOP.has(m[0].toLowerCase())) add(m[0], 1);
  }
  return weights;
}

/**
 * 任务与 spec 的相关性（加权词重合）。deltas = [{ capability, requirement, scenarios }]（requirement 级）。
 * 返回按分数降序的 [{ capability, requirement, scenarios, score }]，最多 limit 条；分数 0 不返回——
 * 宁可空着让人去读 specs，也不硬塞无关 scenario。
 */
export function relatedScenarios(taskText, deltas, { limit = 4 } = {}) {
  const weights = taskTokens(taskText);
  if (weights.size === 0) return [];
  const scoreHay = (hay) => {
    let s = 0;
    for (const [t, w] of weights) if (hay.includes(t)) s += w;
    return s;
  };
  // 阈值：≥ 3 才算相关（= 命中一个高权重标识符，或 ≥ 3 个普通词）。单个普通词重合是噪声。
  const MIN_SCORE = 3;
  const hits = [];
  for (const d of deltas) {
    const scenarios = (d.scenarios ?? [])
      .map((s) => ({ s, sc: scoreHay(`${s.name} ${s.body}`.toLowerCase()) }))
      .filter((x) => x.sc >= MIN_SCORE)
      .sort((a, b) => b.sc - a.sc);
    const reqScore = scoreHay(d.requirement.toLowerCase());
    if (scenarios.length > 0 || reqScore >= MIN_SCORE) {
      hits.push({
        capability: d.capability,
        requirement: d.requirement,
        scenarios: scenarios.map((x) => x.s),
        score: reqScore + scenarios.reduce((n, x) => n + x.sc, 0),
      });
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** design 决策摘录：按 `## ` / `### ` 标题切块，取与任务 token 相关的块；无命中则取「决策」类章节。 */
export function designExcerpt(designMd, taskText) {
  if (!designMd) return [];
  const sections = [];
  let cur = null;
  for (const raw of designMd.split(/\r?\n/)) {
    const h = raw.match(/^(##+) (.+)$/);
    if (h) {
      cur = { level: h[1].length, title: h[2].trim(), body: [] };
      sections.push(cur);
      continue;
    }
    if (cur) cur.body.push(raw);
  }
  for (const s of sections) s.body = s.body.join('\n').trim();
  const weights = taskTokens(taskText);
  const scoreOf = (s) => {
    const hay = `${s.title} ${s.body}`.toLowerCase();
    let score = 0;
    for (const [t, w] of weights) if (hay.includes(t)) score += w;
    return score;
  };
  const scored = sections.map((s) => ({ s, score: scoreOf(s) })).sort((a, b) => b.score - a.score);
  const hit = scored.filter((x) => x.score >= 3);
  if (hit.length > 0) return hit.slice(0, 4).map((x) => x.s);
  // 兜底：标题含「决策 / Decision / Constraints / 约束 / Goals」的章节
  return sections.filter((s) => /decision|决策|constraint|约束|goal|目标/i.test(s.title)).slice(0, 4);
}

/** 从 OpenSpec `instructions apply --json` 的 contextFiles 读 spec delta；返回 [{ capability, ...parseSpecDelta }]。 */
export function loadSpecDeltas(contextFiles) {
  const out = [];
  for (const f of contextFiles?.specs ?? []) {
    const m = path.basename(path.dirname(f));
    out.push({ capability: m, requirements: parseSpecDelta(readFileSync(f, 'utf8')) });
  }
  return out;
}

/**
 * 生成一份简报。ctx = { runId, change, schemaName, task, tasksMd, specDeltas, designMd, globalConstraints, projectContext }
 * 返回 { file, content }。
 */
export function renderBrief(ctx) {
  const { runId, change, schemaName, task, tasksMd, specDeltas = [], designMd = null, globalConstraints = [], projectContext = null } = ctx;
  const { heading, line } = extractTaskBlock(tasksMd, task);
  const rel = relatedScenarios(line, specDeltas.flatMap((d) => d.requirements.map((r) => ({ ...r, capability: d.capability }))));
  const design = designExcerpt(designMd, line);

  const L = [];
  L.push(`# Task ${task.id} 简报 — ${change}`);
  L.push('');
  L.push(`> run: \`${runId}\` · schema: \`${schemaName}\` · 由 \`harness.mjs brief\` 从 OpenSpec 上下文生成，请勿手改。`);
  L.push('');
  L.push('## 1. 任务');
  L.push('');
  if (heading) {
    L.push(`分组：**${heading}**`);
    L.push('');
  }
  L.push(line);
  L.push('');
  L.push('> 这是你的全部需求。只做这一条；不要顺手改相邻任务。');
  L.push('');
  L.push('## 2. 相关 spec scenario（验收口径）');
  L.push('');
  if (rel.length === 0) {
    L.push('（本任务文本未直接命中任何 scenario；实现前请读 change 的 specs/ 确认验收口径。）');
  } else {
    for (const r of rel) {
      L.push(`### \`${r.capability}\` / ${r.requirement}`);
      L.push('');
      for (const s of r.scenarios) {
        L.push(`#### ${s.name}`);
        L.push('');
        L.push(s.body);
        L.push('');
      }
    }
  }
  L.push('');
  L.push('## 3. design 决策摘录');
  L.push('');
  if (design.length === 0) {
    L.push(designMd ? '（design.md 中没有与本任务直接相关的章节；仍须通读 design.md 的 Global Constraints。）' : '（本 change 没有 design.md。）');
  } else {
    for (const s of design) {
      L.push(`### ${s.title}`);
      L.push('');
      L.push(s.body);
      L.push('');
    }
  }
  L.push('');
  L.push('## 4. 全局约束');
  L.push('');
  if (globalConstraints.length > 0) for (const c of globalConstraints) L.push(`- ${c}`);
  else L.push('- （无显式约束；遵守 AGENTS.md 与项目上下文。）');
  L.push('');
  if (projectContext) {
    L.push('<details><summary>项目上下文（openspec context）</summary>');
    L.push('');
    L.push(projectContext);
    L.push('');
    L.push('</details>');
    L.push('');
  }
  L.push('## 5. 交付');
  L.push('');
  L.push('- 完成后 commit（小步、可读 message），然后由编排器运行 `harness.mjs task complete` 勾选。');
  L.push('- 不要自己勾 tasks.md（单一写者原则）；不要派子 agent。');
  L.push('- 报告状态：DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED，附测试证据。');
  L.push('');
  return { content: L.join('\n'), rel };
}

/** 写入 .harness/runs/<run-id>/task-<N>-brief.md；返回绝对路径。 */
export function writeBrief(root, ctx) {
  const dir = path.join(runsDir(root), ctx.runId);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `task-${ctx.task.id}-brief.md`);
  const { content } = renderBrief(ctx);
  writeFileAtomic(file, content);
  return file;
}
