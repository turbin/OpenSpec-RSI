import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

// .harness/tasks 待办池 lint（harness D9）。规则从 scripts/todo-lint.mjs 迁移而来：
// 只换目录（issue/ → .harness/tasks/）与状态语义（中文四态 → todo|doing|done|blocked），
// 双向一致的执法口径不变。
const tasksLib = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'extensions', 'harness', 'scripts', 'lib', 'tasks.mjs');

async function load() {
  return import(tasksLib);
}

function mkRoot(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-tasks-'));
  fs.mkdirSync(path.join(root, '.harness', 'tasks'), { recursive: true });
  return root;
}

function writeTodo(
  root: string,
  id: string,
  opts: { status?: string; title?: string; summary?: string } = {},
): void {
  const { status = 'todo', title = `标题 ${id}`, summary = `摘要 ${id}` } = opts;
  const fm = ['---', `id: ${id}`, `title: ${title}`, `status: ${status}`, `summary: ${summary}`, '---', '正文'].join('\n');
  fs.writeFileSync(path.join(root, '.harness', 'tasks', `${id}.md`), fm);
}

function writeIndex(root: string, rows: string[]): void {
  fs.writeFileSync(
    path.join(root, '.harness', 'tasks', 'INDEX.md'),
    '# header\n' + (rows.length ? rows.join('\n') + '\n' : ''),
  );
}

describe('harness tasks lint', () => {
  it('合法文件 + 一致 INDEX → 无违规（正常路径必须可用，不是只会报错）', async () => {
    const { lintTasks } = await load();
    const root = mkRoot();
    writeTodo(root, 'todo-001', { summary: '一致摘要' });
    writeIndex(root, ['| todo-001 | 标题 todo-001 | todo | 一致摘要 |']);
    expect(lintTasks(root).violations).toEqual([]);
  });

  it('四个状态值都被接受', async () => {
    const { lintTasks } = await load();
    const root = mkRoot();
    const statuses = ['todo', 'doing', 'done', 'blocked'];
    const rows: string[] = [];
    statuses.forEach((s, i) => {
      writeTodo(root, `t-${s}`, { status: s, title: `标题 t-${s}`, summary: `摘要 t-${s}` });
      rows.push(`| t-${s} | 标题 t-${s} | ${s} | 摘要 t-${s} |`);
    });
    writeIndex(root, rows);
    expect(lintTasks(root).violations).toEqual([]);
  });

  it('open 只列 status≠done 的条目（开工前列给用户选）', async () => {
    const { lintTasks } = await load();
    const root = mkRoot();
    writeTodo(root, 'a', { status: 'todo', title: '待做', summary: 's-a' });
    writeTodo(root, 'b', { status: 'done', title: '做完', summary: 's-b' });
    writeIndex(root, [
      '| a | 待做 | todo | s-a |',
      '| b | 做完 | done | s-b |',
    ]);
    const { open } = lintTasks(root);
    expect(open.map((t) => t.id)).toEqual(['a']);
  });

  it('文件无对应 INDEX 行 → 违规', async () => {
    const { lintTasks } = await load();
    const root = mkRoot();
    writeTodo(root, 'todo-001');
    const { violations } = lintTasks(root);
    expect(violations.some((v) => v.includes('todo-001') && v.includes('缺'))).toBe(true);
  });

  it('孤儿索引行：INDEX 有行、无对应文件 → 违规', async () => {
    const { lintTasks } = await load();
    const root = mkRoot();
    writeIndex(root, ['| todo-ghost | 标题 | todo | 摘要 |']);
    const { violations } = lintTasks(root);
    expect(violations.some((v) => v.includes('todo-ghost') && v.includes('无对应'))).toBe(true);
  });

  it('列漂移：INDEX 行与文件 frontmatter 不一致 → 违规', async () => {
    const { lintTasks } = await load();
    const root = mkRoot();
    writeTodo(root, 'todo-001', { summary: '真实摘要' });
    writeIndex(root, ['| todo-001 | 标题 todo-001 | todo | 漂移的摘要 |']);
    const { violations } = lintTasks(root);
    expect(violations.some((v) => v.includes('todo-001') && v.includes('不一致'))).toBe(true);
  });

  it('缺 INDEX → 违规', async () => {
    const { lintTasks } = await load();
    const root = mkRoot();
    writeTodo(root, 'todo-001');
    const { violations } = lintTasks(root);
    expect(violations.some((v) => v.includes('缺索引'))).toBe(true);
  });

  it('状态不在四态 → 违规', async () => {
    const { lintTasks } = await load();
    const root = mkRoot();
    writeTodo(root, 'todo-001', { status: '已完成' });
    const { violations } = lintTasks(root);
    expect(violations.some((v) => v.includes('todo-001') && v.includes('状态'))).toBe(true);
  });

  it('文件名-id 不符 → 违规', async () => {
    const { lintTasks } = await load();
    const root = mkRoot();
    const fm = ['---', 'id: bar', 'title: t', 'status: todo', 'summary: s', '---', 'x'].join('\n');
    fs.writeFileSync(path.join(root, '.harness', 'tasks', 'foo.md'), fm);
    const { violations } = lintTasks(root);
    expect(violations.some((v) => v.includes('foo.md') && v.includes('id'))).toBe(true);
  });

  it('summary 含 | → 违规（不静默错解）', async () => {
    const { lintTasks } = await load();
    const root = mkRoot();
    writeTodo(root, 'todo-001', { summary: '含|竖线' });
    const { violations } = lintTasks(root);
    expect(violations.some((v) => v.includes('todo-001') && v.includes('summary'))).toBe(true);
  });

  it('INDEX 重复 id → 违规（不静默去重）', async () => {
    const { lintTasks } = await load();
    const root = mkRoot();
    writeTodo(root, 'todo-001', { status: 'done' });
    writeIndex(root, [
      '| todo-001 | 标题 todo-001 | todo | 摘要 todo-001 |',
      '| todo-001 | 标题 todo-001 | done | 摘要 todo-001 |',
    ]);
    const { violations } = lintTasks(root);
    expect(violations.some((v) => v.includes('todo-001') && v.includes('重复'))).toBe(true);
  });

  it('没有 .harness/tasks 目录 → 无违规、不崩溃', async () => {
    const { lintTasks } = await load();
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-tasks-empty-'));
    expect(lintTasks(root)).toEqual({ violations: [], open: [] });
  });
});
