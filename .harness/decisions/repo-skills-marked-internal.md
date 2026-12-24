---
id: repo-skills-marked-internal
date: 2026-12-24
change: harness-foundation
status: accepted
title: .agents/skills 下的仓内 skill 必须标 metadata.internal: true
keywords: [skills, agents-skills, internal, publish, skills-cli]
---
本仓 \`.agents/skills/<name>/\` 下的每个 skill 都必须在 frontmatter 里声明 \`metadata:\n  internal: true\`。\`grill-me\` 和 \`harness-apply\` 的源文件（\`extensions/harness/skills/\`）同样带这个标记，installer 原样复制。

理由：\`npx skills add Fission-AI/OpenSpec\` 会扫描整个仓，\`.agents/skills/\` 里没有标 internal 的目录会被当成官方 skill 发布给所有安装者。\`internal\` 只对发布工具有意义，不影响 OpenCode 加载——同目录下现有的 4 个 skill 都带它且照常可用。

后果：
- \`test/core/global-skills.test.ts\` 强制这条规则：该目录下任何一个 skill 缺标记，测试就红。
- 新增 skill 时先在源（\`extensions/<pkg>/skills/\`）加标记，再经 installer 落位，不要手改 \`.agents/skills/\` 下的安装副本。
