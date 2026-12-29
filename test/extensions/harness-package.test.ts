import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_SUPERPOWERS, superpowersRef } from '../../extensions/harness/scripts/install.mjs';

// harness 扩展包的交付面测试（Round 4 提案 §5 的 CI-2 路线：不改 ci.yml，进 pnpm test）。
//
// 三件事：
//   1. lib 行为契约冒烟（smoke.mjs 在真实临时 git 仓里驱动状态机 / 恢复 / 锁 / decisions / tasks）
//   2. installer：fail-closed、幂等、--check 退出码、plugin 锁定
//   3. 已安装副本与源一致（dogfood 仓里 .harness/ 是安装产物，漂移了就是坏档）
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const scriptsDir = path.join(repoRoot, 'extensions', 'harness', 'scripts');
const smoke = path.join(scriptsDir, 'lib', 'smoke.mjs');
const install = path.join(scriptsDir, 'install.mjs');

function runNode(script: string, args: string[] = [], cwd?: string) {
  const r = spawnSync(process.execPath, [script, ...args], { encoding: 'utf-8', cwd });
  return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}

describe('harness lib smoke', () => {
  it('smoke 全过（exit 0），且没有 FAIL 行', () => {
    const r = runNode(smoke);
    expect(r.status, `${r.stdout}\n${r.stderr}`).toBe(0);
    expect(r.stdout).toMatch(/smoke: \d+ ok, 0 failed/);
    expect(r.stdout).not.toContain('FAIL');
    // 行为契约的数量下限：有人删检查项时这里会红，避免「全绿」是因为没测
    const ok = Number(/smoke: (\d+) ok/.exec(r.stdout)?.[1] ?? 0);
    expect(ok).toBeGreaterThanOrEqual(44);
  }, 60_000);
});

describe('harness installer', () => {
  function makeProject(): string {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-install-'));
    fs.writeFileSync(path.join(root, '.gitignore'), 'node_modules/\n');
    return root;
  }

  function runInstall(root: string, args: string[] = []) {
    return runNode(install, ['--project', root, ...args]);
  }

  it('首次 --check：列出全部待写项并 exit 1；安装后 --check 全 skip 且 exit 0（幂等）', () => {
    const root = makeProject();
    const before = runInstall(root, ['--check']);
    expect(before.status).toBe(1);
    expect(before.stdout).toContain('check: 需要安装/更新');
    // installer 用 path.relative 输出平台原生分隔符（Windows 是反斜杠），比较前归一成 /
    const plan = before.stdout.replace(/\\/g, '/');
    for (const f of ['.harness/harness.mjs', '.harness/lib/progress.mjs', '.agents/skills/grill-me', '.agents/skills/harness-apply', 'opencode.json']) {
      expect(plan, `计划里应有 ${f}`).toContain(f);
    }
    // --check 不得写任何文件
    expect(fs.existsSync(path.join(root, '.harness'))).toBe(false);
    expect(fs.existsSync(path.join(root, 'opencode.json'))).toBe(false);

    const first = runInstall(root);
    expect(first.status, `${first.stdout}\n${first.stderr}`).toBe(0);

    const after = runInstall(root, ['--check']);
    expect(after.status, after.stdout).toBe(0);
    expect(after.stdout).toContain('check: 已是最新');
    expect(after.stdout).not.toMatch(/^\s*write/m);
    expect(after.stdout).not.toMatch(/^\s*append/m);
  }, 60_000);

  it('落位内容：运行时、skills、plugin 锁定、.gitignore 运行态规则', () => {
    const root = makeProject();
    expect(runInstall(root).status).toBe(0);

    expect(fs.existsSync(path.join(root, '.harness', 'harness.mjs'))).toBe(true);
    expect(fs.existsSync(path.join(root, '.harness', 'lib', 'progress.mjs'))).toBe(true);
    expect(fs.existsSync(path.join(root, '.agents', 'skills', 'grill-me', 'SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(root, '.agents', 'skills', 'harness-apply', 'SKILL.md'))).toBe(true);
    // installer 自身与 smoke 不落位：安装的是运行时，不是开发工具
    expect(fs.existsSync(path.join(root, '.harness', 'install.mjs'))).toBe(false);

    const oc = JSON.parse(fs.readFileSync(path.join(root, 'opencode.json'), 'utf-8'));
    expect(oc.plugins.some((p: string) => /^superpowers@git\+https:\/\/github\.com\/obra\/superpowers\.git#v\d+\.\d+\.\d+$/.test(p))).toBe(true);

    const gi = fs.readFileSync(path.join(root, '.gitignore'), 'utf-8');
    for (const rule of ['.harness/progress.json', '.harness/progress.md', '.harness/runs/', '.harness/.lock/']) {
      expect(gi, `.gitignore 应含 ${rule}`).toContain(rule);
    }
    // 原有规则保留
    expect(gi).toContain('node_modules/');
  }, 60_000);

  it('重复安装不追加重复的 .gitignore 规则', () => {
    const root = makeProject();
    expect(runInstall(root).status).toBe(0);
    expect(runInstall(root).status).toBe(0);
    const gi = fs.readFileSync(path.join(root, '.gitignore'), 'utf-8');
    expect(gi.split('.harness/progress.json').length - 1).toBe(1);
    expect(gi.split('# .harness runtime').length - 1).toBe(1);
  }, 60_000);

  it('opencode.json 已有其他 plugin：保留并追加 superpowers；已是正确版本：不动', () => {
    const root = makeProject();
    fs.writeFileSync(path.join(root, 'opencode.json'), JSON.stringify({ plugins: ['other@npm'], custom: 1 }, null, 2));
    expect(runInstall(root).status).toBe(0);
    let oc = JSON.parse(fs.readFileSync(path.join(root, 'opencode.json'), 'utf-8'));
    expect(oc.plugins).toEqual(['other@npm', superpowersRef(DEFAULT_SUPERPOWERS)]);
    expect(oc.custom).toBe(1);

    const snapshot = fs.readFileSync(path.join(root, 'opencode.json'), 'utf-8');
    expect(runInstall(root).status).toBe(0);
    expect(fs.readFileSync(path.join(root, 'opencode.json'), 'utf-8')).toBe(snapshot);
  }, 60_000);

  it('把已存在的 superpowers 条目改写成指定版本（--superpowers-version）', () => {
    const root = makeProject();
    fs.writeFileSync(path.join(root, 'opencode.json'), JSON.stringify({ plugins: ['superpowers@npm'] }, null, 2));
    const r = runInstall(root, ['--superpowers-version', 'v6.1.1']);
    expect(r.status, r.stderr).toBe(0);
    const oc = JSON.parse(fs.readFileSync(path.join(root, 'opencode.json'), 'utf-8'));
    // 参数透传：显式版本覆盖默认值
    expect(oc.plugins).toEqual([superpowersRef('v6.1.1')]);
  }, 60_000);

  it('fail-closed：opencode.json 被忽略 → 拒绝且不写任何文件', () => {
    const root = makeProject();
    fs.writeFileSync(path.join(root, '.gitignore'), 'node_modules/\nopencode.json\n');
    const r = runInstall(root);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('opencode.json');
    expect(fs.existsSync(path.join(root, '.harness'))).toBe(false);
    expect(fs.existsSync(path.join(root, 'opencode.json'))).toBe(false);
  }, 60_000);

  it('fail-closed：opencode.json 不是合法 JSON → 拒绝，不覆盖用户文件', () => {
    const root = makeProject();
    fs.writeFileSync(path.join(root, 'opencode.json'), '{ not json');
    const r = runInstall(root);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('合法 JSON');
    expect(fs.readFileSync(path.join(root, 'opencode.json'), 'utf-8')).toBe('{ not json');
    expect(fs.existsSync(path.join(root, '.harness'))).toBe(false);
  }, 60_000);

  it('非法版本号 → usage 错误 exit 2', () => {
    const root = makeProject();
    const r = runInstall(root, ['--superpowers-version', 'latest']);
    expect(r.status).toBe(2);
    expect(fs.existsSync(path.join(root, '.harness'))).toBe(false);
  });

  it('未知参数 → exit 2', () => {
    expect(runInstall(makeProject(), ['--nope']).status).toBe(2);
  });
});

describe('harness installed copy matches source (dogfood)', () => {
  const RUNTIME_FILES = ['harness.mjs', 'lib/brief.mjs', 'lib/decisions.mjs', 'lib/paths.mjs', 'lib/progress.mjs', 'lib/tasks.mjs'];
  const SKILLS = ['grill-me', 'harness-apply'];

  for (const f of RUNTIME_FILES) {
    it(`.harness/${f} 与 extensions/harness/scripts/${f} 逐字节一致`, () => {
      const src = fs.readFileSync(path.join(scriptsDir, f), 'utf-8');
      const dst = fs.readFileSync(path.join(repoRoot, '.harness', f), 'utf-8');
      expect(dst, `已安装副本漂移：重新运行 node extensions/harness/scripts/install.mjs --project .`).toBe(src);
    });
  }
  for (const s of SKILLS) {
    it(`.agents/skills/${s}/SKILL.md 与扩展包内一致`, () => {
      const src = fs.readFileSync(path.join(repoRoot, 'extensions', 'harness', 'skills', s, 'SKILL.md'), 'utf-8');
      const dst = fs.readFileSync(path.join(repoRoot, '.agents', 'skills', s, 'SKILL.md'), 'utf-8');
      expect(dst, `已安装 skill 漂移：重新运行 installer`).toBe(src);
    });
  }

  it('opencode.json 锁定了版本化的 superpowers，且没有被 git 忽略', () => {
    const oc = JSON.parse(fs.readFileSync(path.join(repoRoot, 'opencode.json'), 'utf-8'));
    expect(oc.plugins.some((p: string) => /^superpowers@git\+https:\/\/github\.com\/obra\/superpowers\.git#v\d+\.\d+\.\d+$/.test(p))).toBe(true);
    const r = spawnSync('git', ['check-ignore', '-q', 'opencode.json'], { cwd: repoRoot });
    expect(r.status, 'opencode.json 被 git 忽略了（Q14-A 要求入 git）').toBe(1);
  });

  it('运行态被 git 忽略，稳定资产没有', () => {
    const ignored = ['.harness/progress.json', '.harness/progress.md', '.harness/runs/x/brief.md', '.harness/.lock/'];
    const tracked = ['.harness/decisions/INDEX.md', '.harness/tasks/INDEX.md', '.harness/harness.mjs', '.agents/skills/grill-me/SKILL.md'];
    for (const p of ignored) {
      expect(spawnSync('git', ['check-ignore', '-q', p], { cwd: repoRoot }).status, `${p} 应被忽略`).toBe(0);
    }
    for (const p of tracked) {
      expect(spawnSync('git', ['check-ignore', '-q', p], { cwd: repoRoot }).status, `${p} 不应被忽略`).toBe(1);
    }
  });

  // 本仓自身的稳定资产：规则本身在临时仓里测过了（harness-tasks.test.ts / smoke），
  // 这里守的是「这个仓的档案有没有漂移」。注意两个 lint 的返回形状不同：
  // lintDecisions → string[]（violations），lintTasks → { violations, open }。
  // （Round 4 提案 §5 的 CI 接线，自 PR #15 摘出，待 owner 确认后合并。）
  it('本仓 .harness/decisions 过 lint（frontmatter 合法、INDEX 与重算结果一致）', async () => {
    const { lintDecisions } = await import(path.join(scriptsDir, 'lib', 'decisions.mjs'));
    const violations = lintDecisions(repoRoot);
    expect(violations, `node .harness/harness.mjs decisions index 重新生成 INDEX；violations:\n${violations.join('\n')}`).toEqual([]);
  });

  it('本仓 .harness/tasks 过 lint（INDEX ↔ 文件双向一致）', async () => {
    const { lintTasks } = await import(path.join(scriptsDir, 'lib', 'tasks.mjs'));
    const { violations } = lintTasks(repoRoot);
    expect(violations, violations.join('\n')).toEqual([]);
  });
});
