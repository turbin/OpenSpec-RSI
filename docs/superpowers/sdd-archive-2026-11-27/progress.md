# SDD ledger — plan: /mnt/external-2T/workspace/OpenSpec/docs/superpowers/plans/2026-11-26-tdd-e2e-extension.md

## Preflight conflict scan (2026-11-26)

| Pair | Produces vs Consumes | Finding | Ruling |
|---|---|---|---|
| T1 ↔ T7 | T1: extensions/tdd-e2e/schema/** vs T7: install 复制 schema 目录 | 无冲突，T7 依赖 T1 产物 | 按序执行 |
| T2 ↔ T3 | computeInputKeyV1({projectRoot,planningRoot,include})→{version:1,hash,fileCount,warnings} vs gate 前后指纹 | 签名一致 | 无 |
| T3 ↔ T4 | gate 留 --finalize 占位 vs T4 实现 | 计划自洽（T3 测试不断言 --finalize） | 无 |
| T3 ↔ T5 | config.mjs 的 loadProjectConfig/discoverCommand/parseChangeMetadata vs lint 判定链 | 名称一致 | 无 |
| T4 ↔ T5 | verifyBundle/publishBundle/createRunId vs lint 快照绑定与复用 | 名称一致 | 无 |
| T5 ↔ T6 | 同文件 e2e-lint.mjs，--gate 先、--archive-gate --execute 后 | 顺序依赖，计划已排 | 无 |
| T7 ↔ T8 | install 落位 openspec/tdd-e2e/ vs CI 运行 install→lint --gate | 一致 | 无 |

| Task | Self-consistency | Finding | Ruling |
|---|---|---|---|
| T1 | 测试断言 ids 顺序 vs Step 3 插入位置 | 一致（proposal,specs,tests,design,tasks,evidence） | 无 |
| T1 | schema fork 的 instruction 全文与 spec-driven 重复 | 计划明令 + parity 测试钉住（R10 缓解） | 非评审缺陷，维持 |
| T2 | EXCLUDED_GENERATED 含 .staging/ 但 .staging 在 evidence/ 内 | 冗余无害 | 保留 |
| T5 | docs-only 判定需要 diff 基线，计划未定参数面 | 缺口 | Ruling: lint --gate 提供 --base 参数（CI 显式传目标分支/合成结果），缺省回退 merge-base；测试用本地提交模拟 — 若错只改参数面 |
| T8 | "docs-only 路径过滤"若做成 CI job 级 paths-filter 会跳过判定层 | 与判定表（免重跑不免判定）冲突 | Ruling: gate job 不加 paths-filter，重跑豁免由 --gate 内部 SKIP-EXEC 处理 — 若错改 CI 接线 |

Scan complete. Rulings recorded. Dispatching Task 1.

## Progress

- BASE (Task 1): b72e48b9cdda51339f052c9e4cc56b9dabcd4289
- Worktree: /home/turbineyan/.local/share/opencode/worktree/adc547/tdd-e2e-extension (branch feat/tdd-e2e-extension)
- 基线：vitest run 254 文件 6563 passed / 0 failed（worktree 就绪）
- Task 1 implementer: DONE — commits 80ccfdc, 50d38e6；测试 3/3 + 邻域 37/37；报告 task-1-report.md
- Task 1 review: dispatched (review-b72e48b..50d38e6.diff)
- Task 1 review verdict: Needs fixes — Important×1（superpowers 组合条款缺"可加严补充不可放松"要素、双锚歧义，schema.yaml:189-191）
- Task 1: minor (deferred): 权威条款硬折行把"不要创建/文件"拆行（schema.yaml:309-310，YAML | 保留换行使交付文本断词）
- Task 1: minor (deferred): 测试未钉 tasks 红绿/apply 收尾/tests superpowers/DAG 文案断言（brief 原文即此测试，plan-mandated）
- Task 1: minor (deferred): parity 测试名"unchanged instructions"实比 templates，改名消歧
- Task 1: minor (deferred): evidence requires inline 风格与 block混用（语义等价）
- Task 1: Ruling: 第二提交用 `fix(ext):` 前缀 — 计划意图是 conventional 风格（feat(ext) 用于 feature），fix 提交用 fix(ext) 符合意图 — 若错改提交信息即可
- Task 1: fix round 1/5 dispatched (resume ses_de8b929acffeyDLjTO6ZkVdRe2)
- Task 1: fix round 1/5 (1 addressed, 0 open — superpowers 条款三要素；commits 50d38e6..f74d111)
- Task 1: complete (commits b72e48b..f74d111, review clean after 1 fix round)
- BASE (Task 2): f74d1117a523f66509eed96a3f83c17281b93958
- Task 2: dispatched (fingerprint lib)
- Task 2: NEEDS_CONTEXT（计划测试4 写未跟踪 runner 文件与设计 §6.3"未跟踪须显式声明"矛盾）— Ruling: 采纳选项 (a)，测试4 改为先提交 runner 文件再修改断言 hash 变化（保住"runner 不在排除清单"的设计意图；原测试与设计矛盾，设计为权威）— 若错回退选项 (b) 特殊遍历
- Task 2: re-dispatched with ruling
- Task 2 implementer: DONE — commit 1fe026b（4/4 PASS，测试4 裁定落地 tracked 版）；报告 task-2-report.md
- Task 2 review: dispatched (review-f74d111..1fe026b.diff)
- Task 2: complete (commits f74d111..1fe026b, review clean, Approved)
- Task 2: minor (deferred): EXCLUDED_GENERATED 分支被 PLANNING 遮蔽不可达，测试2 归因偏移 — 给谓词加注释/改测名或直测谓词
- Task 2: minor (deferred): 排除路径的 missing/not-a-file warning 应在 isExcluded 后抑制（symlink throw 保持无条件）
- Task 2: minor (deferred): include 绝对路径会进 hash key（跨机不稳定）；planningRoot 相对 cwd 解析且不查存在性 — 需 fail-loud/文档化根须绝对
- Task 2: minor (deferred): 异常文件名（非 UTF8/含反斜杠）静默降级 — encoding buffer 或文档化限制
- Task 2: minor (deferred): 裁定行为（symlink throw/include-missing/store-mode 双根计数）未入提交测试 — 移 3-4 个 sanity 用例入提交文件
- Task 2: minor (deferred): 提交信息与 brief Step 5 字面不一致（cosmetic）
- Task 2: ⚠️ 裁定确认：输入键 v1 的"策略版本 hash"由 gate/lint 判定层组合（lib 只出内容 hash）——Task 5 dispatch 必带此要求；store 模式 planningRoot tracked 文件不进基集 = 裁定 4 原文（L2 残余，双仓接线），非缺陷
- BASE (Task 3): 1fe026bf81146522fceaa1d0f2fdd752e0de72e1
- Task 3: dispatched (config.mjs + e2e-gate run protocol)
- Task 3 implementer: DONE_WITH_CONCERNS — commit 9c02153（28/28 PASS + 邻域 69/69）；报告 task-3-report.md
- Task 3: Ruling: 关切①豁免语义 — 接受现状（gate 的 skip 分支 = 本地提示层 exit 0+status:skipped，plan Interfaces 本就含 skipApproved；授权硬判定在 lint --gate/--archive-gate 即 E2/E4 边界，裸 skip 越不过）— 若错收紧为 gate 也查 allowlist — 附加：Task 7 README 必须写明"gate skip 是本地提示、豁免授权由 lint 判定"
- Task 3: Ruling: 关切②--timeout 参数 — 放行（brief 测试引用了它，超时=红需要）；关切③有命令就跑 — 保守方向正确放行；关切④staging 路径相对 change — Task 4 dispatch 必带对齐要求
- Task 3 review: dispatched
- Task 3: complete (commits 1fe026b..9c02153, review clean, Approved)
- Task 3: ⚠️ 裁定：'CI 不执行 change-metadata' 执法点 = Task 5 承接（lint 权威重跑只接受 trusted 源命令；仅 change-metadata 源 → 权威判定 FAIL 'no-trusted-command'；记录 commandSource 仅信息性）——Task 5 dispatch 必带；gate 直接在 CI 跑 --rerun 属接线外旁路 → README（Task 7）写明"CI 唯一入口是 lint --gate"
- Task 3: minor (deferred): --finalize 占位无自动化测试（exit 2 + not-implemented 断言）
- Task 3: minor (deferred): 已实现未测边界（pre-commit 合法值/--timeout 非法值/未知参数/skip 守卫）
- Task 3: minor (deferred): staging 写失败吞原始 exitCode（payload 应带 originalExitCode/status）
- Task 3: minor (deferred): 每次运行读 3 次 config（TOCTOU：policyVersion 可能 hash 到不同内容）— 读一次透传
- Task 3: minor (deferred): loadProjectConfig 空白 command 不折 null（未来消费者直用有装绿口）
- BASE (Task 4): 9c021534a46f4c9674ab9424d73eafa4c3d34049
- Task 4: dispatched (--finalize 幂等 + bundle)
- Task 4 implementer: DONE — commit a2cd9ea（38/38 PASS + 邻域 79/79）；报告 task-4-report.md
- Task 4: Ruling: 关切①②组合键范围 — 设计 §6.3"本地硬路径冻结"明文"运行输入、台账、.openspec.yaml 元数据、策略标识一并进 run bundle 输入键"，仅 .openspec.yaml 不够 — 组合键必须覆盖：fingerprint(业务/测试输入) + change 规划面(specs/**、tests/**、.openspec.yaml 内容 hash) + policyVersion — 修键 + 补"改台账 → 新 run"用例（先于评审，Task 2 先例）
- Task 4: Ruling: 关心③红灯照常发布 bundle（诊断价值，复用条件已排除红灯）放行；陈旧锁无 PID 检测 → minor deferred（README 写人工删锁）
- Task 4: fix round (pre-review ruling) dispatched
- Task 4 fix: DONE — commit 17c6f03（组合键三段公式 + 规划面入键，40/40 + 邻域 81/81，变异抽查过）
- Task 4 review: dispatched (review-9c02153..17c6f03.diff)
- Task 4: complete (commits 9c02153..17c6f03, review clean, Approved)
- Task 4: ⚠️ 裁定：两态 JSON 标识串（local-finalized/committed-pending-ci）为实现标签，设计未钉字面 — 非缺口
- Task 4: minor (deferred): cleanStaleStaging 无差别清空 .staging（并发非 finalize staging 误删）— 只删早于锁获取的条目
- Task 4: minor (deferred): 硬崩溃残留 .run-lock 恒 run-locked 需人工删；releaseRunLock 吞 unlink 失败 — 文档写恢复方式
- Task 4: minor (deferred): 组合键两级嵌套 sha256 与裁定字面单层不同（功能等价，测试锁死形态）
- Task 4: minor (deferred): 清单校验仅结构级（artifacts 删除与未配置混淆；内容复验归 Task 5 — Task 5 dispatch 必带）
- Task 4: minor (deferred): record.artifacts 写入对非 finalize 路径生效（staging JSON 形态变化，双方测试未断言差异）
- Task 4: minor (deferred): 豁免投影硬编码"- 无"（豁免通道放行时投影失真）
- Task 4: minor (deferred): EXDEV 回退/失败清理/evidence.md 残缺路径无用例
- Task 4: minor (deferred): specs/tests 根为普通文件时静默跳过不入键（可考虑 fail-closed）
- BASE (Task 5): 17c6f034450a77ce2660b4babcd3dcd65250ed7e
- Task 5: dispatched (--gate 权威判定)
- Task 5 implementer: DONE — commit f4763f7（25/25 + 邻域 106/106，3 组变异抽查过，8 裁定全落地）；报告 task-5-report.md
- Task 5 concerns: ①allowlist 编码 JSON 对象字符串（config.mjs 钉 string[]）②受审快照 hash 取规划面避免授权自指死锁 ③元数据编辑规则已实现 ④all-changes 非 tdd-driven 仍要绿 bundle — 待评审独立判断
- Task 5 review: dispatched (review-17c6f03..f4763f7.diff, glm-5.3)
- Task 5 review verdict: Needs fixes — Important×1（isDocPath 深层通配 docs 段 → 代码经目录名绕过强制重跑，违反"code-only 必须重跑"）
- Task 5: ⚠️ 裁定：'bundle 标豁免' 执法点 = Task 6 承接（--archive-gate 归档时把 EXEMPT 判定写入归档记录可审计；Task 5 三态输出已承载判定本身）— Task 6 dispatch 必带
- Task 5: Ruling: Minor3 计划强制的 150 行重复（glob/produces/runCommand 双副本）— 接受现状（任务边界所限），终审可裁定抽 lib/glob.mjs
- Task 5: minor (deferred): 未知 schema 值（banana）不 fail-closed（enforce 下绕过 schema-bypass）
- Task 5: minor (deferred): skip_specs 在 PROTECTED_META_KEYS 外（翻转可把 FAIL 变 NA）
- Task 5: minor (deferred): 台账 matches 空能力单元格当通配（fail-open 于 fail-closed 结构内）
- Task 5: minor (deferred): 需求头正则 ^###\s+Requirement: 比核心 \s* 严（误报 FAIL）
- Task 5: minor (deferred): inspection-set 死字段 forced
- Task 5: minor (deferred): lint 超时红/stale-inputs/forced+干净树聚合三分支无测试
- Task 5: minor (deferred): 报告行数不准确（~830 vs 1089）；3 子用例未走 RED（自审修复，已披露）
- Task 5: fix round 1/5 dispatched (resume ses_de77ba0a7ffeTJMGWNNwzqgvRR)
- Task 5 fix round 1: DONE — commit 3ea5f15（isDocPath 顶层锚定+白名单 fail-closed，26/26 + 邻域 107/107，RED→GREEN）
- Task 5: Ruling: 根级 .md 也强制重跑 — 接受严格口径（fail-closed 优先；白名单扩权会重开绕行面）— README（Task 7）写明 docs-only 定义 = 顶层 docs//docs-lab/ 白名单扩展名
- Task 5: re-review dispatched (FIX_BASE f4763f7)
- Task 5: fix round 1/5 (1 addressed, 0 open — isDocPath 顶层锚定+白名单，commits f4763f7..3ea5f15)
- Task 5: complete (commits 17c6f03..3ea5f15, review clean after 1 fix round)
- BASE (Task 6): 3ea5f157e4702b32bf2f0af3cad9203a13fc022a
- Task 6: dispatched (--archive-gate --execute 受管归档)
- Task 6 implementer: DONE — commit ca99ac1（9/9 + 邻域 116/116，RED→GREEN）；报告 task-6-report.md；concerns：①非红放行（skip_specs 已钉）②判定红=目标 change ③快照复验注入机制 ④sync 文本级比对
- Task 6 review: dispatched (review-3ea5f15..ca99ac1.diff)
- Task 6: complete (commits 3ea5f15..ca99ac1, review clean, Approved)
- Task 6: ⚠️ 裁定：sync 文本级比对 = 裁定 3 字面口径（正文级不在本任务）；out-of-scope 空过/回退失败保留路径无用例 → minor
- Task 6: minor (deferred): 并发归档幻影目录窗口（锁后校验 .openspec.yaml 存在性）
- Task 6: minor (deferred): existsSync 不覆盖 broken symlink（改 lstatSync）
- Task 6: minor (deferred): mkdirSync(archiveDir) 无语义化错误码；失败留空 archive/
- Task 6: minor (deferred): 记录半写未清理（catch 中 !moved && exists → rm）
- Task 6: minor (deferred): rename 期 TOCTOU no-clobber 与回退保留路径两分支无用例
- Task 6: minor (deferred): out-of-scope 快照空过分支无用例
- Task 6: minor (deferred): 快照复验注入机制间接（可补直改受测文件用例）
- BASE (Task 7): ca99ac1e0c94602e3ae56077e0997803760cf1e2
- Task 7: dispatched (install + README + docs)
- Task 7 implementer: DONE（重试后） — commit 2b68fcb（7/7 + 邻域 122/122，RED→GREEN）；报告 task-7-report.md
- Task 7: Ruling: install schema-refresh 覆盖式 — 与 experience-loop 先例一致，放行；README 须写明 update 覆盖已装 schema
- Task 7: 必修携带 → Task 8：test/ci-docs-only.test.ts 在 ca99ac1 基线已失败（Task 5 lint 测试标题含字面量 "docs-lab" 触发）——Task 8 CI 接线时必须修复至绿（加 docs 作业或改措辞，实现者建议）
- Task 7 review: dispatched
- Task 7 review verdict: Needs fixes — Important×3（①README:58 声明的 typo 诊断无实现——设计 §6.3 明文要求，属 Task 3/5 面缺口 ②pre-commit 样例缺 pass_filenames:false + 虚构 pass_fail_mode 键 + system 待弃用 ③pre-commit 入口非 --gate）
- Task 7: Ruling: ③以设计 :546 为准（CI/pre-commit 样例单入口 --gate），plan :386 措辞较窄不采；①typo 诊断补实现（lint 侧 warnings 通道，非拦截）而非删文档——设计为权威
- Task 7: minor (deferred): 用例名与断言相反（空项目退出 0 vs 实际 1）
- Task 7: minor (deferred): 失败消息单引号不插值
- Task 7: minor (deferred): 报告 TDD 数字 7 vs 实测 6（存档口径更正）
- Task 7: minor (deferred): 源缺失用例机制脆弱（extRoot 指向 tmpdir）+ 遗留思考注释
- Task 7: minor (deferred): install main() 无 .catch；schema rm 后复制中途中断半态（同 experience-loop 先例）
- Task 7: minor (deferred): scripts 目标不清理陈旧文件（两步应同策略）
- Task 7: minor (deferred): glossary 字母序错位（Deliverables 应在 Delta 前）
- Task 7: minor (deferred): docs-lab 新页未登记 README/overview 目录索引
- Task 7: minor (deferred): 控制台样例截断真实输出（install 追加两行提示）
- Task 7: fix round 1/5 dispatched (resume ses_de562f055ffe3mHLM821CaSV6Q)
- Task 7: fix round 1/5 (3 addressed, 0 open — typo 诊断入 lint warnings 通道、pre-commit 样例三修、入口 --gate；commits 2b68fcb..c915e07)
- Task 7: complete (commits ca99ac1..c915e07, review clean after 1 fix round)
- BASE (Task 8): c915e07cb34b98ba53af874f9365280b1fbb93fc
- Task 8: dispatched (dogfood 接线 + 全量验证)
- Task 8 implementer: DONE — commits 64d4e46, 211a098（全量 vitest 0 failures 6652 passed、ci-docs-only 2 passed、tsc 0、CI 本地等价 gate PASS、试点冒烟含归档 2026-11-27-pilot-tdd 绿、树干净）；报告 task-8-report.md
- Task 8: Ruling: 关切①install 落位 untracked 致 docs-only SKIP-EXEC 不触发 — fail-closed 方向放行（宁重跑勿漏跑），根治（提交落位产物或 gitignore）留终审/合并后
- Task 8: Ruling: 关切②裸 shell 依赖 GITHUB_PATH — CI 实测通过，提交 tdd-e2e.config.json 加固留后续；关切③分支保护聚合接线 = 合并期运维项（交用户）
- Task 8 review: dispatched
- Task 8 review verdict: Needs fixes — Critical×1（ci.yml:242 GITHUB_PATH 同步骤内惰性 → gate 127 红 → 全 CI 红；报告的"CI 实测通过"无 run 证据且与本地测量自相矛盾）
- Task 8: minor (deferred): 步骤名 "e2e gate" 不符兄弟步骤 Title-Case 惯例（改 "Run e2e gate"）
- Task 8: ⚠️ 裁定：ci-docs-only 修法核验为"改被查物"（checker 字节未动 + 反掏空守卫在），保持原意图 ✓；分支保护聚合接线属合并期运维（交用户）
- Task 8: fix round 1/5 dispatched (resume ses_de5363623ffeQv5te11Qz5h41S)
- **事故记录（2026-01-27 11:19-11:29）**：主仓 .git 被外部强制重建为单提交 b634b98 并 force-push 至 turbin/OpenSpec-RSI；原历史（Task1-8 全部提交）本地销毁且从未推送（远端无 feat/tdd-e2e-extension）。worktree 成孤儿（gitdir 指针失效）
- **抢救**：worktree 文件完好 → 新仓建分支 feat/tdd-e2e-extension（自 b634b98）→ rsync 移植 → 分组 3 提交：362489e（extension）、d412533（docs）、9146480（dogfood 含 ci.yml export PATH 修复）；issue/INDEX.md 保留新 main 的 todo-002（用户新增，勿删）；install 落位产物保持 untracked
- Task 8 fix round 1: BLOCKED→已解决 — 修复文件经移植入 9146480；A/B 实证（无 export→127/FAIL，同块 export→PASS）与 ci-docs-only 2 passed 见 task-8-report.md；**scoped re-review 改为文件级复核（git 基线随事故丢失），并入终审交叉项**
- Task 8 fix round 1 (file-level re-review): dispatched
- Task 8 fix round 1 (file-level re-review): ADDRESSED，无新破损（export-before-gate: true、GITHUB_PATH 写仅存注释、7 步顺序/聚合断言/YAML 解析全过、A/B 证据机制自洽）— 注：复核报告"uncommitted"为读报告事故节的过时信息，修复实际已随 9146480 入库
- Task 8: complete (commits c915e07..9146480（移植后 362489e/d412533/9146480），review clean after 1 fix round + file-level re-review)
- 全量验证（新分支）：vitest run 260 文件/6652 用例 0 失败（132s）；聚焦 test/extensions + ci-docs-only 125/125
- 终审：whole-branch review dispatched (mimo-v2.6-pro, package b634b98..9146480, 含 deferred-minor triage 任务)
- 终审 verdict: **With fixes** — C1×1（契约一受信版本未实现：命令/策略/判定器全解析自候选 checkout）、I×4（I1 skip_specs 不在 PROTECTED_META_KEYS、I2 三个告警类缺二、I3 未知 schema 不 fail-closed、I4 bundle 缺台账快照）、M×5；47 条延后 triage：merge 前必修仅 T5-25（=I1），其余合并后分批
- **Ruling C1**：采纳方案 (a) 实现 `--policy-ref`（受信 ref 解析命令/策略，默认 origin/main，本地回退 working-tree+警告；CI gate 步加参）——契约一硬标准保留不改设计；judge 脚本钉扎与 CODEOWNERS/分支保护 = 合并期运维清单（交用户，与 required-checks 接线同批）；不采纳 (c) 修改设计迁就 R13
- **Ruling 终审 declined 13 项**：全部确认设计原意（tasks.md 不入键=设计明文排除，checkbox 每勾会旋键；schema:spec-driven 合法脱管=R12 已登记；原生归档绕过/store/skill 触点/红史不可证=设计明示边界；其余已裁定或 §9 明文留 builder）
- **Ruling 终审保留二项**：T5 双副本 → 合并后抽 lib/glob.mjs；T8-① 落位产物 → 合并后**入库**（不 gitignore，使 runner 真正入指纹）
- 修复波 dispatched（ONE fixer: C1a+I1+I2+I3+I4）
- 修复波 DONE — commits 20ca05b/0c83681/a5ca5d8/d2e777a/3df548a/a747be0（F1-F5，136/136 + 全量 6665 绿 + tsc 0）；报告 final-fix-wave-report.md
- 修复波 scoped re-review: **All addressed, no new breakage**（F1 五语义点逐一核过：指纹仍取 working tree、policyVersion=ref 内容哈希、回退 fail-safe 带警告、git show 失败语义、ci.yml fetch-depth:0 配合）
- 修复波 re-review 范围外 5 项 → deferred 合并后跟进：①diff-outside-inputs 对 glob include 精确匹配误报+change 触碰常态告警（噪音级）②verifyBundle 只验 tests/ 目录在场（内容由 planningHash 键失配兜底）③F4 可发现集合不含包级/用户级 schema 目录（未 install 前 fail-closed，方向安全，README 补注）④isTriviallyGreenCommand 不覆盖 `cmd || true` 掩蔽形态⑤自举边界=origin/main 无 test:e2e 至首 PR gate fail-closed（合并期运维清单，交用户）
- 终审闭环：final review →单次修复波 → 单次 scoped 复审 → 全部 ADDRESSED；无第二修复波
- 收尾前备份：ledger + final-fix-wave-report 拷至 docs/superpowers/（.git 事故后judgment：证据不随 workspace 删除）

