# Decisions

> 由 `harness.mjs decisions index` 生成，请勿手改。正文见各文件；本索引只做时间线 + 摘要 + 关键词。
> 收录范围：跨 change 的工程决策、被否决的备选方案。change 内部决策留在其 design.md。

## Timeline

| date | id | status | change | title | keywords |
| --- | --- | --- | --- | --- | --- |
| 2026-12-28 | [ci-docs-md-pure-exclusion](ci-docs-md-pure-exclusion.md) | accepted | harness-foundation | 5-2 的机制形态是纯排除清单：从文档排除里拿出 .harness/** 与 .agents/** | `ci` `docs-only` `exclusion` `last-match-wins` `workflow` |
| 2026-12-28 | [rejected-ci-docs-md-positive-entries](rejected-ci-docs-md-positive-entries.md) | rejected | harness-foundation | 否决：用正向条目让 .harness/**、.agents/** 的 .md 触发 CI 测试 | `ci` `docs-only` `positive-entries` `workflow` `predicate` |
| 2026-12-25 | [archive-gate-deferred](archive-gate-deferred.md) | accepted | harness-foundation | 归档门禁（CI-4）推迟：等 harness 跑过 2–3 个真实 change 后以 opt-in 再议 | `ci` `archive-gate` `tdd-e2e` `opt-in` `ledger` |
| 2026-12-25 | [ci-docs-md-trigger-tests](ci-docs-md-trigger-tests.md) | accepted | harness-foundation | .harness/** 与 .agents/** 的 .md 改动也触发 CI 测试（改被锁白名单） | `ci` `docs-only` `whitelist` `markdown` `harness` |
| 2026-12-25 | [ci-harness-vitest-route](ci-harness-vitest-route.md) | accepted | harness-foundation | harness CI 走 CI-2：smoke/installer 一致性进 vitest（pnpm test），不改 workflow | `ci` `vitest` `pnpm-test` `smoke` `installer` |
| 2026-12-25 | [config-json-deferred](config-json-deferred.md) | accepted | harness-foundation | .harness/config.json 暂不入 git，第一次需要覆盖默认值时再加 | `config` `config-json` `defaults` `load-config` |
| 2026-12-25 | [decisions-search-single-term](decisions-search-single-term.md) | accepted | harness-foundation | decisions search 暂不加强为多词 AND（<100 条不过早优化） | `decisions` `search` `keywords` `grep` `optimization` |
| 2026-12-25 | [directory-map-lives-in-agents-md](directory-map-lives-in-agents-md.md) | accepted | harness-foundation | 「按目的选目录」完整表只放 AGENTS.md，各 INDEX 头部只放一行指向 | `agreements` `directory` `index` `search` `single-source` |
| 2026-12-25 | [doctor-git-check-ignore](doctor-git-check-ignore.md) | accepted | harness-foundation | doctor 增加 git check-ignore 双向检查（实施随 CI 后续 PR） | `doctor` `git` `check-ignore` `gitignore` `ci` |
| 2026-12-25 | [experience-library-stays-in-openspec](experience-library-stays-in-openspec.md) | accepted | harness-foundation | 经验库不迁移，保持 openspec/experience/；harness 只加检索入口 | `experience` `openspec` `storage` `migration` `experience-loop` |
| 2026-12-25 | [grill-me-searches-experience](grill-me-searches-experience.md) | accepted | harness-foundation | grill-me 提问前先检索经验库，把相关教训作为问题素材 | `grill-me` `experience` `questions` `retrieval` `lessons` |
| 2026-12-25 | [proposal-resolution-archive](proposal-resolution-archive.md) | accepted | harness-foundation | 已拍板的提案保留原文：frontmatter 标 status 并回链 decision | `proposals` `resolution` `status` `archive` `decisions` |
| 2026-12-25 | [todo-queue-history-doc-frozen](todo-queue-history-doc-frozen.md) | accepted | harness-foundation | docs/superpowers/plans/2026-11-20-todo-queue.md 保留不改（历史文档） | `docs` `todo-queue` `history` `plans` `migration` |
| 2026-12-25 | [rejected-ci-smoke-in-lint-job](rejected-ci-smoke-in-lint-job.md) | rejected | harness-foundation | 否决：CI-1——把 smoke 接进现有 Lint & Type Check job | `ci` `smoke` `lint-job` `workflow` `vitest` |
| 2026-12-25 | [rejected-delete-proposal-after-resolution](rejected-delete-proposal-after-resolution.md) | rejected | harness-foundation | 否决：拍板后删除提案文件，只留 decision | `proposals` `resolution` `delete` `archive` |
| 2026-12-25 | [rejected-migrate-experience-to-harness](rejected-migrate-experience-to-harness.md) | rejected | harness-foundation | 否决：把经验库迁到 .harness/experience/（含双写/软链变体） | `experience` `harness` `migration` `symlink` `experience-loop` |
| 2026-12-24 | [brief-from-instructions-json](brief-from-instructions-json.md) | accepted | harness-foundation | 简报由 instructions apply --json 生成，不解析 Markdown 猜任务 | `brief` `instructions` `tasks-md` `scenarios` `relevance` |
| 2026-12-24 | [decisions-dir-fixed](decisions-dir-fixed.md) | accepted | harness-foundation | .harness/decisions/ 固定在代码仓根，不可配置 | `decisions` `layout` `repo-root` `config` |
| 2026-12-24 | [decisions-index-summary-only](decisions-index-summary-only.md) | accepted | harness-foundation | decisions/INDEX.md 只放时间线、一行摘要和关键词 | `decisions` `index` `search` `summary` |
| 2026-12-24 | [decisions-scope](decisions-scope.md) | accepted | harness-foundation | decisions/ 只收跨 change 的工程决策和被否决的备选方案 | `decisions` `scope` `design-md` `rejected-alternatives` |
| 2026-12-24 | [dual-progress-files](dual-progress-files.md) | accepted | harness-foundation | progress.json 是机读权威，progress.md 是人读投影 | `progress` `ledger` `projection` `sdd-compatible` `atomic` |
| 2026-12-24 | [extension-package-route](extension-package-route.md) | accepted | harness-foundation | harness 以可安装扩展包交付，不改 src/core 与官方模板 | `extension` `install` `boundary` `dogfood` |
| 2026-12-24 | [grill-me-self-contained](grill-me-self-contained.md) | accepted | harness-foundation | grill-me 自带 status→instructions 循环，不改动 propose | `grill-me` `propose` `template` `instructions` `boundary` |
| 2026-12-24 | [harness-anchored-at-repo-root](harness-anchored-at-repo-root.md) | accepted | harness-foundation | .harness/ 锚定代码仓根，不跟 OpenSpec store 走 | `anchor` `repo-root` `worktree` `store` `openspec-root` |
| 2026-12-24 | [host-agnostic-protocol](host-agnostic-protocol.md) | accepted | harness-foundation | 协议与宿主无关，宿主能力在运行时探测 | `protocol` `capability-detection` `host` `opencode` |
| 2026-12-24 | [project-level-superpowers-pin](project-level-superpowers-pin.md) | accepted | harness-foundation | superpowers 项目级安装并在 opencode.json 里锁定版本 | `superpowers` `opencode-json` `plugin` `version-pin` `install` |
| 2026-12-24 | [quality-over-speed](quality-over-speed.md) | accepted | harness-foundation | 多 agent 编排以质量与上下文隔离为先，不以并行吞吐为先 | `multi-agent` `orchestration` `serial` `quality` |
| 2026-12-24 | [recovery-trusts-git](recovery-trusts-git.md) | accepted | harness-foundation | 恢复以 git 为准，不信记忆 | `recovery` `recover` `git` `interrupt` `dirty-tree` |
| 2026-12-24 | [repo-skills-marked-internal](repo-skills-marked-internal.md) | accepted | harness-foundation | .agents/skills 下的仓内 skill 必须标 metadata.internal: true | `skills` `agents-skills` `internal` `publish` `skills-cli` |
| 2026-12-24 | [reuse-superpowers-mechanisms](reuse-superpowers-mechanisms.md) | accepted | harness-foundation | superpowers 已有的机制直接复用，不重写 | `superpowers` `sdd` `dedupe` `review` `fix-loop` |
| 2026-12-24 | [runtime-gitignored](runtime-gitignored.md) | accepted | harness-foundation | .harness 运行态 git-ignore，稳定资产入 git | `gitignore` `runtime` `fingerprint` `decisions` `progress` |
| 2026-12-24 | [task-state-machine](task-state-machine.md) | accepted | harness-foundation | 任务状态机：done 只能经 needs_review 到达，base 在首次派发时记录 | `state-machine` `transitions` `base` `attempts` `needs-confirm` |
| 2026-12-24 | [tasks-pool-and-change-checklists](tasks-pool-and-change-checklists.md) | accepted | harness-foundation | 待办池在 .harness/tasks，change 清单留在 tasks.md，派发简报进 .harness/runs | `tasks` `tasks-md` `runs` `layout` `migration` |
| 2026-12-24 | [rejected-degraded-fallback](rejected-degraded-fallback.md) | rejected | harness-foundation | 否决：superpowers 缺失时降级运行 | `superpowers` `fallback` `degraded` `doctor` `quality` |
| 2026-12-24 | [rejected-modify-core](rejected-modify-core.md) | rejected | harness-foundation | 否决：直接改 src/core 和官方 openspec-* 模板 | `core` `templates` `boundary` `upstream` |
| 2026-12-24 | [rejected-parallel-default](rejected-parallel-default.md) | rejected | harness-foundation | 否决：默认并行派发多个实现者 | `parallel` `throughput` `worktree` `merge` `quality` |
| 2026-12-24 | [rejected-single-json-progress](rejected-single-json-progress.md) | rejected | harness-foundation | 否决：只保留 progress.json，不做人读投影 | `progress` `markdown` `projection` `sdd` |
| 2026-12-24 | [rejected-step-checkboxes-in-tasks-md](rejected-step-checkboxes-in-tasks-md.md) | rejected | harness-foundation | 否决：在 tasks.md 里写 Step 级复选框 | `tasks-md` `checkbox` `step` `progress-count` `openspec` |
| 2026-12-24 | [rejected-superpowers-v6-1-1](rejected-superpowers-v6-1-1.md) | rejected | harness-foundation | 否决：按指示锁定 superpowers v6.1.1 | `superpowers` `version-pin` `v6.1.1` `v7.1.0` `load-error` |
| 2026-12-24 | [rejected-task-brief-reuse](rejected-task-brief-reuse.md) | rejected | harness-foundation | 否决：复用 superpowers 的 task-brief 脚本生成简报 | `task-brief` `brief` `tasks-md` `checkbox` `sdd` |

## Summaries

- **ci-docs-md-pure-exclusion** (accepted, 2026-12-28) — 5-2 的机制形态修正为纯排除清单：在 CI `code` 过滤器的文档排除（last-match-wins）里拿出 `.harness/**`、`.agents/**`，让这两个目录里的 `.md` 计入 code。
- **rejected-ci-docs-md-positive-entries** (rejected, 2026-12-28) — 给 CI `code` 过滤器加 `.harness/**`、`.agents/**` 正向条目（或拆成独立 filter 再合取），让这两个目录的 `.md` 触发测试。
- **archive-gate-deferred** (accepted, 2026-12-25) — tdd-e2e 归档门禁暂不接 harness：等 harness 跑过 2–3 个真实 change、状态机稳定后再议，届时以 opt-in 形式提供。
- **ci-docs-md-trigger-tests** (accepted, 2026-12-25) — CI 的 `code` 过滤把 `.harness/**` 与 `.agents/**` 从文档排除里拿出来：这两个目录的 `.md` 改动也触发 `Test` job。
- **ci-harness-vitest-route** (accepted, 2026-12-25) — harness 的 CI 路线选 CI-2：lib 冒烟与 installer 一致性检查写成 vitest（`test/extensions/harness-*.test.ts`），进 `pnpm test`；不新增 workflow 步骤。
- **config-json-deferred** (accepted, 2026-12-25) — `.harness/config.json` 暂不提交：缺失时 `loadConfig` 返回默认值，而默认值对本仓够用（串行、`maxFixRounds: 3`）。
- **decisions-search-single-term** (accepted, 2026-12-25) — `decisions search` 保持现在的单关键词子串匹配（大小写不敏感），不实现多词 AND。
- **directory-map-lives-in-agents-md** (accepted, 2026-12-25) — 「按目的选目录」的完整表与检索步骤只在仓库根 `AGENTS.md` 维护；decisions / tasks / experience 三个 INDEX 头部各放一行指向它，不复制表格。
- **doctor-git-check-ignore** (accepted, 2026-12-25) — `doctor` 增加一条检查：用 `git check-ignore` 双向确认——「该跟踪的没被 ignore、不该跟踪的被 ignore」。
- **experience-library-stays-in-openspec** (accepted, 2026-12-25) — 经验库保持 `openspec/experience/` 不迁移；harness 只在自己的检索约定里指向它（3-b 已把检索加进 grill-me）。
- **grill-me-searches-experience** (accepted, 2026-12-25) — `grill-me` 提问前先检索 `openspec/experience/`（INDEX / tags / grep），把相关教训纳入问题素材。
- **proposal-resolution-archive** (accepted, 2026-12-25) — 已拍板的提案保留原文：加 `status: accepted|rejected` frontmatter，并在文首链到对应的 decision；不删除。
- **todo-queue-history-doc-frozen** (accepted, 2026-12-25) — `docs/superpowers/plans/2026-11-20-todo-queue.md` 保留原样：它是 2026-11-20 的实施计划，描述当时的事实（旧 `issue/` 机制），不是现行约定。
- **rejected-ci-smoke-in-lint-job** (rejected, 2026-12-25) — 把 `extensions/harness/scripts/lib/smoke.mjs` 作为一步加进 `ci.yml` 的 Lint & Type Check job（CI-1 路线）。
- **rejected-delete-proposal-after-resolution** (rejected, 2026-12-25) — 提案一旦拍板就从 `.harness/proposals/` 删除，结论只保留在 `.harness/decisions/`。
- **rejected-migrate-experience-to-harness** (rejected, 2026-12-25) — 把经验库从 `openspec/experience/` 迁到 `.harness/experience/`，或采用双写 / 软链过渡。
- **brief-from-instructions-json** (accepted, 2026-12-24) — 派发简报由 `harness.mjs brief <id>` 读 `openspec instructions apply --change X --json` 生成：任务原文、它必须满足的 spec 场景、约束它的 design 片段、全局约束。
- **decisions-dir-fixed** (accepted, 2026-12-24) — `.harness/decisions/` 的位置固定为 `<代码仓根>/.harness/decisions/`，`config.json` 不能改它（改了 `loadConfig` 直接报 `config-invalid`）。
- **decisions-index-summary-only** (accepted, 2026-12-24) — `decisions/INDEX.md` 只有三块：时间线表（date / id / status / change / title / keywords）、每文件一行摘要、「怎么找」指引。不放决策正文。
- **decisions-scope** (accepted, 2026-12-24) — `.harness/decisions/` 只收两类：① 跨 change 生效的工程决策；② 被否决的备选方案及其理由。单个 change 内部的决策留在它的 `design.md`。
- **dual-progress-files** (accepted, 2026-12-24) — 进展是双文件：`.harness/progress.json`（机读权威，原子写，只由脚本写）+ `.harness/progress.md`（人读投影，由 JSON 生成）。
- **extension-package-route** (accepted, 2026-12-24) — harness 作为纯扩展包（`extensions/harness/` + `install.mjs`）交付，并在本仓 dogfood；不修改 `src/core/`，不修改任何 `openspec-*` 官方模板。
- **grill-me-self-contained** (accepted, 2026-12-24) — `grill-me` 是独立 skill：自己走 `openspec status --json` → `openspec instructions <artifact> --json` → 写入 `resolvedOutputPath` 的循环；`openspec-propose` skill 与 CLI 的 propose 命令一行不改。
- **harness-anchored-at-repo-root** (accepted, 2026-12-24) — `.harness/` 永远在代码工程仓根（`git rev-parse --show-toplevel`，在 worktree 里就是该 worktree 的根）。定位 `openspec/` 用 CLI 返回的 `root.path` / `planningHome`，定位 `.harness/` 一律用代码仓根或显式 `--project`。
- **host-agnostic-protocol** (accepted, 2026-12-24) — harness 的协议（账本、简报、恢复、状态机）不绑定任何 agent 宿主；需要宿主能力的地方（派发子 agent、模型选择）在运行时探测。
- **project-level-superpowers-pin** (accepted, 2026-12-24) — superpowers 必须安装且必须集成，没有降级回退；安装方式是项目级 `opencode.json` 的 `plugins` 数组，带版本锁定；不做全局安装。
- **quality-over-speed** (accepted, 2026-12-24) — 多 agent 的收益来自「新鲜上下文 + 独立审查」，不是来自并行提速；所以默认串行，一次只跑一个实现者。
- **recovery-trusts-git** (accepted, 2026-12-24) — 中断后 `harness.mjs recover` 校验账本：commit SHA 必须存在、`base..head` 必须在当前分支上、`tasks.md` 的勾选必须与账本一致。账本与 git 不符时以 git 为准修正账本。
- **repo-skills-marked-internal** (accepted, 2026-12-24) — 本仓 \`.agents/skills/<name>/\` 下的每个 skill 都必须在 frontmatter 里声明 \`metadata:\n  internal: true\`。\`grill-me\` 和 \`harness-apply\` 的源文件（\`extensions/harness/skills/\`）同样带这个标记，installer 原样复制。
- **reuse-superpowers-mechanisms** (accepted, 2026-12-24) — superpowers（SDD）已经提供实现者/审查者提示模板、review-package、fix loop、final review、模型选择——harness 一律复用，不另写一套。
- **runtime-gitignored** (accepted, 2026-12-24) — `.harness/` 里运行态（`progress.json`、`progress.md`、`runs/`、`.lock/`）git-ignore；稳定资产（`decisions/`、`tasks/`、`proposals/`、安装后的脚本）入 git。git 跟踪的符号链接不用。
- **task-state-machine** (accepted, 2026-12-24) — 任务状态：`pending → in_progress → needs_review → done`；`in_progress → done` 被禁止。旁路状态 `blocked`（外部依赖卡住）和 `needs_confirm`（恢复时发现未提交改动，等人工裁决）。
- **tasks-pool-and-change-checklists** (accepted, 2026-12-24) — 三层任务各归其位：待办池在 `.harness/tasks/`，change 的实施清单在 `openspec/changes/<name>/tasks.md`，每次派发的简报在 `.harness/runs/`。三者的生命周期和读者都不同，不要混。
- **rejected-degraded-fallback** (rejected, 2026-12-24) — superpowers 不可用时，harness 退回到「没有 SDD 质量循环」的简化模式继续跑。
- **rejected-modify-core** (rejected, 2026-12-24) — 把 harness 的能力直接做进 CLI core 和官方 skill 模板。
- **rejected-parallel-default** (rejected, 2026-12-24) — 为了吞吐，默认同时派发多个实现者。
- **rejected-single-json-progress** (rejected, 2026-12-24) — 进展只存 `progress.json`，需要时人自己去读 JSON。
- **rejected-step-checkboxes-in-tasks-md** (rejected, 2026-12-24) — 在 `openspec/changes/<name>/tasks.md` 的任务下面嵌套 `- [ ]` 步骤，用来跟踪更细的进度。
- **rejected-superpowers-v6-1-1** (rejected, 2026-12-24) — 按原始指示把 superpowers 锁在 `#v6.1.1`。
- **rejected-task-brief-reuse** (rejected, 2026-12-24) — 直接用 superpowers v7.1.0 的 `scripts/task-brief` 生成派发简报，不自己写转换器。

## How to search

> 「按目的选目录」的完整表与检索步骤只放仓库根 `AGENTS.md`（按目的选目录一节），不在此复制（Round 4 4-b）。
> 本目录内：按 keywords 列 grep，例如 `grep -l "ledger" .harness/decisions/*.md`。
