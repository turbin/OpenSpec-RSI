---
id: grill-me-searches-experience
date: 2026-12-25
change: harness-foundation
status: accepted
title: grill-me 提问前先检索经验库，把相关教训作为问题素材
keywords: [grill-me, experience, questions, retrieval, lessons]
---
`grill-me` 提问前先检索 `openspec/experience/`（INDEX / tags / grep），把相关教训纳入问题素材。

理由：grill 的每个问题都是对「过去同类决策踩过什么坑」的重演机会；先查经验库，要么直接把教训变成假设省掉一个问题，要么把教训写进选项的后果里让用户带着事实选。

后果：
- 行为段已写进 grill-me SKILL.md：`active` 教训能回答的问题算「已确定」，声明为假设（标注条目 id）；不能拍板的教训进入选项后果（同样标注 id）。
- grill-me 只读经验库，不写；写路径归 retro。propose 的检索路径一行不改。
- 若经验库没有相关条目（当前就是空的），检索开销是一行 grep，直接进入正常提问流程。
