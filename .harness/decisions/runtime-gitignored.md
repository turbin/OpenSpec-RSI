---
id: runtime-gitignored
date: 2026-12-24
change: harness-foundation
status: accepted
title: .harness 运行态 git-ignore，稳定资产入 git
keywords: [gitignore, runtime, fingerprint, decisions, progress]
---
`.harness/` 里运行态（`progress.json`、`progress.md`、`runs/`、`.lock/`）git-ignore；稳定资产（`decisions/`、`tasks/`、`proposals/`、安装后的脚本）入 git。git 跟踪的符号链接不用。

理由：运行态每次运行都变。进了 git 会进 tdd-e2e 的指纹输入集，触发 stale-inputs 让门禁误报；符号链接被 `fingerprint.mjs` 拒绝。

后果：
- installer 在 `.gitignore` 追加一段由它管理的规则；`doctor` 检查这些规则在。
- `decisions/INDEX.md`、`tasks/INDEX.md` 入 git，所以分支合并时它们是收敛的。
- `proposals/`（未拍板的提案）入 git，但它不是决议，不进 `decisions/`。
