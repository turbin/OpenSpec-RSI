---
status: accepted
---

# Round 4 提案：harness 的目录映射、git 跟踪、经验库迁移、索引检索约定、CI 接线与测试策略

- 状态：**已拍板（2026-12-25）**。11 项待决全部按本文建议采纳；结论已写成决议（`.harness/decisions/`），见下方「拍板结果」。原文保留供追溯论证过程（决议 proposal-resolution-archive）。
- 提出者：harness-foundation 执行者
- 日期：2026-12-24
- 关联决策：`extension-package-route`、`runtime-gitignored`、`decisions-scope`、`tasks-pool-and-change-checklists`、`harness-anchored-at-repo-root`
- 约束：D1（不动 `src/core/` 与官方模板）；PM 指示在 owner 确认前不碰 CI 接线与经验库迁移。因此本文只给事实与选项，**本 PR 没有实施其中任何一项**。

## 拍板结果（2026-12-25，11 项全部按建议采纳）

| 项 | 裁决 | 决议 |
| --- | --- | --- |
| 1-a 已拍板提案的处置 | 保留原文 + `status` frontmatter + 回链 decision | [proposal-resolution-archive](../decisions/proposal-resolution-archive.md)；否决拍板后删除：[rejected-delete-proposal-after-resolution](../decisions/rejected-delete-proposal-after-resolution.md) |
| 1-b config.json | 暂不提交，等第一次需要覆盖默认值时再加 | [config-json-deferred](../decisions/config-json-deferred.md) |
| 2-a doctor git check-ignore | 做；实施随 CI 后续 PR | [doctor-git-check-ignore](../decisions/doctor-git-check-ignore.md) |
| 2-b 旧 todo-queue 计划文档 | 保留不改（历史文档） | [todo-queue-history-doc-frozen](../decisions/todo-queue-history-doc-frozen.md) |
| 3-a 经验库迁移 | 不迁，保持 `openspec/experience/`；harness 只加检索入口 | [experience-library-stays-in-openspec](../decisions/experience-library-stays-in-openspec.md)；否决迁移/双写：[rejected-migrate-experience-to-harness](../decisions/rejected-migrate-experience-to-harness.md) |
| 3-b grill-me 检索经验库 | 是：提问前先检索，教训作为问题素材 | [grill-me-searches-experience](../decisions/grill-me-searches-experience.md) |
| 4-a decisions search 多词 AND | 暂不（<100 条不过早优化） | [decisions-search-single-term](../decisions/decisions-search-single-term.md) |
| 4-b 目录表只放 AGENTS.md | 是：完整表只放 AGENTS.md，各 INDEX 头部只放一行指向 | [directory-map-lives-in-agents-md](../decisions/directory-map-lives-in-agents-md.md) |
| 5-1 CI 路线 | CI-2（vitest 进 `pnpm test`，不新增 workflow 步骤）；实施随 CI 后续 PR | [ci-harness-vitest-route](../decisions/ci-harness-vitest-route.md)；否决 CI-1：[rejected-ci-smoke-in-lint-job](../decisions/rejected-ci-smoke-in-lint-job.md) |
| 5-2 `.harness/**`、`.agents/**` 的 `.md` 触发测试 | 是：改被锁白名单；随 CI 后续 PR，单独评审 | [ci-docs-md-trigger-tests](../decisions/ci-docs-md-trigger-tests.md) |
| 5-3 归档门禁（CI-4） | 推迟：2–3 个真实 change 后以 opt-in 再议 | [archive-gate-deferred](../decisions/archive-gate-deferred.md) |

## 0. 一句话总结

| # | 议题 | 建议 | 需要谁拍板 |
| --- | --- | --- | --- |
| 1 | 完整目录映射 | 采纳下表（§1）；`.harness/` 五个子目录各有唯一职责 | owner |
| 2 | git 跟踪清单 | 采纳 §2；installer 增加 `doctor` 检查「该跟踪的没被 ignore」 | owner |
| 3 | 经验库迁移 | **现在不迁**，保持 `openspec/experience/`；在 harness 里只加检索入口 | owner |
| 4 | INDEX 检索约定 | 统一为「按目的选目录 + keywords 列 grep」，写进 AGENTS.md | owner |
| 5 | CI 接线与测试策略 | vitest 已自动覆盖；CI 过滤规则与 `tdd-e2e` 接线有 3 个待决选项 | owner |

---

## 1. 完整目录映射

### 现状（本 PR 已落地）

```
<repo root>/
├── extensions/harness/              # 扩展包源（交付面，入 git）
│   ├── scripts/
│   │   ├── harness.mjs              # CLI 入口（源）
│   │   ├── install.mjs              # 安装器
│   │   └── lib/{paths,progress,brief,decisions,tasks,smoke}.mjs
│   └── skills/{grill-me,harness-apply}/SKILL.md
├── .harness/                        # 控制面（锚定代码仓根，D10）
│   ├── harness.mjs + lib/           # 安装后的运行时副本（入 git，同 tdd-e2e 先例）
│   ├── config.json                  # 可选；缺失用默认值（入 git）
│   ├── decisions/                   # 稳定资产：跨 change 决策 + 被否决方案（入 git）
│   ├── tasks/                       # 稳定资产：持久待办池，原 issue/（入 git）
│   ├── proposals/                   # 稳定资产：未拍板的提案（入 git）
│   ├── progress.json                # 运行态：机读权威账本（git-ignore）
│   ├── progress.md                  # 运行态：人读投影（git-ignore）
│   ├── runs/<run-id>/               # 运行态：派发简报（git-ignore）
│   └── .lock/                       # 运行态：mkdir 原子锁（git-ignore）
├── .agents/skills/{grill-me,harness-apply}/   # 安装后的 skill（入 git）
├── opencode.json                    # 项目级 plugin 锁定（入 git，Q14-A）
└── openspec/experience/             # 经验库（现有，未动，见 §3）
```

### 每个目录回答的问题

| 想知道什么 | 去哪找 | git |
| --- | --- | --- |
| 「为什么这样设计 / 为什么不用 X」 | `.harness/decisions/` | 跟踪 |
| 「还有哪些没定下来的事」 | `.harness/proposals/` | 跟踪 |
| 「以后可能要做的事」 | `.harness/tasks/` | 跟踪 |
| 「某个 change 做了什么」 | `openspec/changes/<name>/` 或 `archive/` | 跟踪 |
| 「系统当前应满足的行为」 | `openspec/specs/<capability>/spec.md` | 跟踪 |
| 「过去踩过什么坑」 | `openspec/experience/` | 跟踪 |
| 「一次 run 派发了什么、审查包在哪」 | `.harness/runs/<run-id>/` | 不跟踪 |
| 「进行到哪了」 | `.harness/progress.md` | 不跟踪 |

### 待决

- **1-a** `proposals/` 里已拍板的提案怎么处理？选项：① 保留原文，加 frontmatter `status: accepted|rejected` 并在文首链到对应 decision；② 拍板后删除，只留 decision。建议 ①——提案里有决策文件放不下的论证过程（事实表、多个选项的对比），保留它才答得出「当时还考虑过什么」。
- **1-b** `.harness/config.json` 是否现在就入 git？目前缺失，`loadConfig` 返回默认值。默认值对本仓够用（串行、`maxFixRounds: 3`）。建议：**暂不提交**，等第一次真的需要覆盖时再加，避免提交一份和默认值一模一样的文件。

---

## 2. git 跟踪清单

### 规则

一句话：**会随每次运行改变的，不跟踪；分支合并时应该收敛的，跟踪。**

| 路径 | 跟踪 | 理由 |
| --- | --- | --- |
| `extensions/harness/**` | 是 | 交付面 |
| `.harness/harness.mjs`、`.harness/lib/**` | 是 | 与 tdd-e2e / experience-loop 的已安装副本先例一致；不跟踪则新 clone 无法运行 |
| `.harness/decisions/**`（含 `INDEX.md`） | 是 | 跨 change 资产，需随分支合并收敛 |
| `.harness/tasks/**`（含 `INDEX.md`） | 是 | 同上 |
| `.harness/proposals/**` | 是 | 同上 |
| `.harness/config.json` | 是（若存在） | 项目级配置 |
| `.harness/progress.json` | **否** | 每次运行都变 |
| `.harness/progress.md` | **否** | 同上；且是投影，可由 JSON 重生成 |
| `.harness/runs/**` | **否** | 每次派发都变 |
| `.harness/.lock/` | **否** | 进程生命周期 |
| `.agents/skills/{grill-me,harness-apply}/**` | 是 | 安装产物，与官方 skill 同位置 |
| `opencode.json` | **是** | Q14-A：项目级 plugin 锁定必须入 git；已从 `.gitignore` 移出 |

### 为什么运行态必须 ignore（不只是「没必要跟踪」）

tdd-e2e 的 `fingerprint.mjs` 把 git 跟踪的文件算进指纹输入集。运行态若被跟踪，每次运行都会让指纹变化，触发 `stale-inputs`，门禁误报。同理，git 跟踪的**符号链接**会被 `fingerprint.mjs` 直接拒绝——所以安装器用复制，不用软链。

### 待决

- **2-a** 建议给 `doctor` 增加一条检查：用 `git check-ignore` 确认「该跟踪的没被 ignore、不该跟踪的被 ignore」。目前 `doctor` 只检查后者（且是字符串匹配 `.gitignore`，不是 `git check-ignore`，用户用全局 gitignore 或 `.git/info/exclude` 排除时查不出来）。本 PR 未实施，因为会改动 `doctor` 的检查集合，属于 CI/门禁语义的变化。
- **2-b** `git rm` 掉的 `issue/`、`scripts/todo-lint.mjs`、`test/todo-lint.test.ts` 已在本 PR 删除；`docs/superpowers/plans/2026-11-20-todo-queue.md` 仍描述旧机制。建议：**保留不改**——它是历史实施计划，描述的是当时的事实；在本文备案即可。

---

## 3. 经验库迁移

### 事实

- 经验库现在的位置是 `openspec/experience/`，由 `extensions/experience-loop` 维护（`experience-lint.mjs`、`recheck.mjs`、`INDEX.md`、`_template.md`）。
- **库里目前没有任何条目**：只有规约文件（README / INDEX / _template / 两个脚本），没有 `exp-*.md`。
- `propose` 的检索和 `retro` 的写入都以 `openspec/experience/` 为硬编码路径；`experience-lint` 按 `INDEX.md` 与条目逐列比对校验。
- 经验库与 `openspec/config.yaml` 的 guidance 是分离的：前者是「生效区」（propose 检索、retro 写入），后者是「人工策展区」。

### 选项

| 选项 | 内容 | 成本 | 风险 |
| --- | --- | --- | --- |
| A | **不迁**。保持 `openspec/experience/`，harness 只在检索约定里指向它 | 零 | 无 |
| B | 迁到 `.harness/experience/` | 改 experience-loop 的 2 个脚本 + lint + 安装器 + 对应测试；改 propose / retro 的读写路径 | experience-loop 是已上线且有测试的扩展；`openspec/` 是 OpenSpec 的标准目录，别的工具和使用者会去那里找 |
| C | 双写 / 软链 | 两份事实 | 立刻漂移；软链被 `fingerprint.mjs` 拒绝 |

### 建议

**选项 A**。理由：

1. 经验库是 OpenSpec 生态的概念（propose 检索它、retro 写它），不是 harness 的概念。把它挪到 `.harness/` 会让两个扩展（experience-loop、harness）互相依赖。
2. 「现在库是空的所以迁移便宜」是个陷阱：真正的成本不在搬文件，而在改 experience-loop 的代码和测试，以及让所有知道 `openspec/experience/` 的人改口。
3. harness 需要的只是「grill 的时候能查到过去的教训」，这是检索入口的问题，不是存储位置的问题——见 §4。

**如果将来确实要迁**（例如 `.harness/` 成为唯一的 agent 状态根），触发条件建议设为：经验库与 harness 之间出现了双向的数据依赖（例如 harness 的恢复流程需要写经验条目），而不是「目录看起来不整齐」。

### 待决

- **3-a** 是否采纳选项 A。
- **3-b** 若采纳：`grill-me` 是否应在提问前先检索经验库（`grep` `openspec/experience/`）并把相关教训作为问题素材？建议是，但这是 `grill-me` 的行为变化，需要单独确认。

---

## 4. INDEX 检索约定

### 现状

三个目录各有一份 INDEX，格式不同：

| INDEX | 生成方式 | 格式 | 一致性保障 |
| --- | --- | --- | --- |
| `.harness/decisions/INDEX.md` | 脚本生成（`decisions index`） | 时间线表 + 每文件一行摘要 + 检索指引 | `decisions lint` 用同一函数重算并逐字节比对 |
| `.harness/tasks/INDEX.md` | 手写 | 一行一条 `\| id \| title \| status \| summary \|` | `tasks lint` 双向比对 |
| `openspec/experience/INDEX.md` | 手写（按 id 排序插入） | 一行一条 `\| id \| capability \| tags \| status \| 教训首行 \|` | `experience-lint` 逐列比对 |

### 为什么 decisions 用生成、tasks 用手写

- decisions 的 INDEX 有排序（时间倒序 + 同日先 accepted 后 rejected）和从正文抽取的摘要，手写容易和文件漂移，且条目会持续增多——所以生成 + 逐字节 lint。
- tasks 的 INDEX 需要人手动改状态（`todo → doing → done`），手写更直接，双向比对足够。

这个差异是有意的，不建议统一。

### 建议的检索约定

写进 `AGENTS.md`（本 PR 已写了一版，可据此修订）：

> **按目的选目录，不要全仓 grep：**
> 1. 先判断你要回答的是哪类问题，用 §1 的表选目录。
> 2. decisions 用 `node .harness/harness.mjs decisions search <词>`（匹配 id / title / keywords / change）。
> 3. 其余目录按 keywords / tags 列 grep，例如 `grep -l "ledger" .harness/decisions/*.md`。
> 4. 都找不到 → 问题本身可能还没有结论，去 `.harness/proposals/` 看是否在提案里；再没有就问人。

### 待决

- **4-a** `decisions search` 目前是子串匹配（大小写不敏感），够用但不支持多词 AND。是否需要加强？建议**暂不**：条目少于 100 时 grep 心智模型更清楚；加索引是过早优化。
- **4-b** 是否把「按目的选目录」的表同时放一份在 `AGENTS.md` 和每个 INDEX 的头部？建议：完整表只放 `AGENTS.md`，各 INDEX 头部只放一行指向它，避免三处维护。

---

## 5. CI 接线与测试策略

### 现状（本 PR 已提交的事实；owner 裁决后更新）

| 层 | 测试 | 在哪跑 | CI 是否自动执行 |
| --- | --- | --- | --- |
| lib 行为契约 | `extensions/harness/scripts/lib/smoke.mjs`（44 项，临时 git 仓），由 `harness-package.test.ts` spawn | `pnpm test` | **是** |
| CLI 端到端 | `test/extensions/harness-cli.test.ts`（31 项，真实临时 git 仓 + 真实 openspec CLI） | `pnpm test` | **是** |
| installer | `test/extensions/harness-package.test.ts`（20 项：真实安装两次的幂等、fail-closed、已安装副本与源逐字节一致、smoke） | `pnpm test` | **是** |
| tasks lint 规则 | `test/extensions/harness-tasks.test.ts`（12 项） | `pnpm test` | **是** |
| 已安装副本漂移 | `harness-package.test.ts` 断言 `.harness/lib/**`、`.agents/skills/**` 与源一致 | `pnpm test` | **是** |

即：下文 CI-2 路线的主体**已经按现状落地**（新增 3 个 vitest 文件，未改 `ci.yml`）。它改变了 `pnpm test` 的内容，仍列出请确认。

### 已确认的事实

- `pnpm test` 在 CI 的 `Test (…)` job 里跑，条件是 `needs.changes.outputs.code == 'true'`。
- `code` 过滤器：`'**'` 减去 `'!docs/**' '!docs-lab/**' '!website/**' '!assets/**' '!*.md'`。所以 **只改 `.md` 的 PR 不触发测试**——例如只改一条决策、一个 skill、一份提案。
- 这个文档路径白名单被 `test/ci-docs-only.test.ts` 锁住，且要求与 `binaries.yml` 里的列表一致（`ci.yml` 注释明示）。改它要同时改两个 workflow 和一个测试。
- `Test` job（第 251 行起）里已经有一行 `node extensions/tdd-e2e/scripts/install.mjs --project .`——扩展安装器在 CI 里跑是有先例的。

### 已知缺口（CI-2 已落地后仍然存在的）

| 缺口 | 后果 | 严重度 |
| --- | --- | --- |
| 只改 `.md` 不触发测试 | 决策 INDEX 与文件不一致（`decisions lint` 应抓的）、skill frontmatter 损坏，CI 不会发现 | 中 |

（owner 裁决：使 `.harness/decisions` / `.harness/tasks` 档案漂移挂 `pnpm test` 的两条 dogfood 断言、`lintDecisions` 换行归一、以及 recover 的 tasks 勾选一致性校验，属「CI 接线」，**不在此 PR**——已拆到后续 PR（`harness/ci-wiring`，见其 PR 描述，引用本提案 §5）。smoke / installer / 已安装副本漂移三项仍由 `harness-package.test.ts` 在本 PR 的 `pnpm test` 里覆盖。）

### 选项

**CI-1：把 smoke 接进现有的 `Lint & Type Check` job**
- 改动：`ci.yml` 的 lint job 增加一步 `node extensions/harness/scripts/lib/smoke.mjs`。
- 优点：改动最小；smoke 自带临时 git 仓，无外部依赖；失败即红。
- 缺点：只覆盖 lib，不覆盖 CLI。
- 前提：lint job 的条件也是 `code == 'true'`，所以同样不处理「只改 `.md`」。

**CI-2：把 smoke 和安装器一致性检查写成 vitest，进 `pnpm test`**
- 改动：新增 `test/extensions/harness-*.test.ts`，在测试里 spawn smoke 与 `install.mjs --check`；**不改 `ci.yml`**。
- 优点：零 workflow 改动；和 tdd-e2e / experience-loop 的测试放在一起；`VITEST_MAX_WORKERS` 的并发控制自动生效。
- 缺点：smoke 要在 vitest 的 fork 池里跑（临时目录 + `git init`），需要确认 `vitest.config.ts` 注入的 `HOME`/`GIT_CONFIG_GLOBAL` 环境不影响它（tdd-e2e 的测试已这样跑，有先例）。
- 这是 **CI-1 的超集且不动 workflow**。

**CI-3：让 `.harness/**` 和 `.agents/**` 的 `.md` 也触发 `code`**
- 改动：在 `code` 过滤器里加回 `'!.harness/**'` 取反（即从文档排除里把这两个目录拿出来），同时改 `binaries.yml` 与 `test/ci-docs-only.test.ts`。
- 优点：决策 / skill / 提案的改动也会跑 lint。
- 缺点：动了被测试锁住的白名单，影响面是「所有 PR 的 CI 触发条件」，不只是 harness。
- 替代做法：不改白名单，改为在 `decisions lint` / `tasks lint` 失败时靠本地 `doctor` 提醒；或把这两个 lint 也放进 CI-2 的 vitest（但只改 `.md` 时 vitest 不跑，无效）。

**CI-4：把 harness 接进 tdd-e2e 的归档门禁**
- 内容：`tdd-driven` schema 的 change 在归档前要求 `.harness/progress.json` 里所有任务 `done`。
- 风险：harness 目前不是所有 change 的必经流程（只有走 `/harness-apply` 的 change 才有账本）。把它设为门禁等于强制所有 `tdd-driven` change 走 harness。
- 建议：**暂不接**。等 harness 跑过 2–3 个真实 change、状态机稳定后再议。届时应作为 opt-in（例如 `config.json` 的 `orchestration.requireLedgerOnArchive`），而不是默认开。

### 建议

1. **已落地，请确认（CI-2）**：smoke 与 installer 一致性检查已写成 vitest（`harness-package.test.ts`），进 `pnpm test`，未改 workflow。它不在「CI 接线需 owner 确认」的范围内（没动 `ci.yml`），但它改变了 `pnpm test` 的内容，所以仍列出请确认。
2. **需要决定（CI-1 vs CI-2）**：若 owner 倾向最小改动且接受只覆盖 lib，选 CI-1；否则 CI-2。
3. **单独决定（CI-3）**：是否让 `.harness/**` 与 `.agents/**` 的 `.md` 触发测试。这是唯一需要动被锁白名单的选项，建议由 owner 明确取舍。
4. **推迟（CI-4）**：归档门禁，等有真实使用数据后再议。

### 测试策略建议（与 CI 选项独立；第一行**尚未实施**，其余已覆盖）

| 对象 | 测试形式 | 现状 |
| --- | --- | --- |
| 纯函数（`renderIndex`、`validateDecision`、`taskTokens`、`relatedScenarios`、`extractGlobalConstraints`、`parseFrontmatter`、`mergeConfig`） | vitest 单测，表格驱动：快、确定、失败信息精确 | 间接覆盖（经 smoke 与 CLI 端到端），无独立单测 |
| 状态机与恢复（`transition`、`recoverProgress`、`rangeContained`） | smoke（真实 git 仓）：行为依赖 git 的真实输出，mock 没有意义 | 已覆盖（smoke 44 项） |
| CLI（`harness.mjs` 各子命令的参数解析、退出码、JSON 输出） | vitest，spawn 真实进程，`--project` 指向临时 git 仓 | 已覆盖（`harness-cli.test.ts` 31 项） |
| installer | vitest，对临时目录安装两次，断言幂等 + `--check` 退出码 | 已覆盖（`harness-package.test.ts` 20 项） |
| `openspec` 桥接（`init` / `sync` / `brief` 读 `instructions --json`） | vitest，用 `OPENSPEC_BIN` 指向本仓 `bin/openspec.js`，在临时仓里 `openspec init` 后跑 | 已覆盖（在 `harness-cli.test.ts` 内） |
| skill 文本 | 不测：skill 是给模型读的指引，用 `doctor` 检查它们存在即可 | — |

---

## 需要-owner-签字的清单

- [ ] 1-a 已拍板提案的处置方式（建议：保留 + 标状态 + 链到 decision）
- [ ] 1-b `.harness/config.json` 是否现在提交（建议：暂不）
- [ ] 2-a `doctor` 是否增加 `git check-ignore` 双向检查（建议：做，单独 PR）
- [ ] 2-b `docs/superpowers/plans/2026-11-20-todo-queue.md` 保留不改（建议：是）
- [ ] 3-a 经验库不迁移，保持 `openspec/experience/`（建议：是）
- [ ] 3-b `grill-me` 提问前是否先检索经验库（建议：是，单独确认）
- [ ] 4-a `decisions search` 暂不加强为多词 AND（建议：是）
- [ ] 4-b 「按目的选目录」完整表只放 `AGENTS.md`（建议：是）
- [ ] 5-1 CI：CI-1（改 workflow）还是 CI-2（vitest，不改 workflow）（建议：CI-2）
- [ ] 5-2 CI：`.harness/**`、`.agents/**` 的 `.md` 是否触发测试（需改被锁白名单）
- [ ] 5-3 CI：归档门禁 CI-4 推迟（建议：是）

以上 11 项已于 2026-12-25 全部按建议采纳，裁决与决议清单见文首「拍板结果」；原文保留供追溯（1-a）。

另有一项与本提案无关但需要 owner 追认：**superpowers 版本锁定为 `v7.1.0` 而非指示的 `v6.1.1`**（v6.1.1 在 OpenCode v2.5.1 上加载失败）。见 `.harness/decisions/rejected-superpowers-v6-1-1.md`。
