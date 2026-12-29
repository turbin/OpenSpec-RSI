---
name: grill-me
description: Interactively grill the user about a change before writing OpenSpec planning artifacts, then produce proposal/specs/design/tasks in the exact `propose` format. Use when the user says "grill me", "grill-me", "先问我再写方案", or wants a change planned through questions rather than a one-shot propose.
disable-model-invocation: true
argument-hint: [change-name or description]
metadata:
  internal: true
---

# Grill me → OpenSpec change

You plan a change by **asking first, writing second**. Every artifact is produced by the same OpenSpec CLI path `propose` uses (`status --json` → `instructions <artifact> --json` → write to `resolvedOutputPath` → `validate`), so the output is byte-compatible with `openspec propose`. What you add is the interrogation: before each artifact, you resolve the decisions that artifact encodes, one question at a time.

**Planning boundary.** This skill creates planning artifacts only. Do not edit project code. When the artifacts are complete, stop and present them; implementation starts only on a new, explicit request (use `harness-apply` for that).

## Hard rules

1. **The CLI is the authority for format.** Never write an artifact from memory or from a template in this file. For every artifact run `openspec instructions <id> --change "<name>" --json` and use its `template` as the structure and its `instruction` as the rules. If a future schema adds a section, you get it for free; if you hardcode, you drift.
2. **One question at a time.** Each question must be answerable in one line. Offer 2–4 concrete options when the answer space is known; otherwise ask open-ended. Never batch questions into a form.
3. **Grill on decisions, not on wording.** You are resolving: scope boundary, externally observable behavior, compatibility, acceptance criteria, rejected alternatives. You are not asking the user to dictate prose.
4. **Stop when the artifact is determined.** A question whose answer you could derive from the codebase, existing specs, or an earlier answer is a bad question — go read instead of asking.
5. **Every answer lands in an artifact.** If an answer does not change proposal / specs / design / tasks, say so and do not ask it.

## Setup

Run from the project root. Resolve the OpenSpec root first:

```bash
openspec list --json
```

If `root` is `null`, stop: follow the project-check rules from `openspec-propose` (never `openspec init` unprompted). If the user named a store, pass `--store "<id>"` on every command below.

Load project context exactly as `propose` does: read `<root.path>/openspec/config.yaml` (`context` field) and treat it as constraints, not as content to copy.

Derive the change name (kebab-case) from the request, or ask if the request is too vague to name. If a change with that name already exists, ask whether to continue it or create a new one.

```bash
openspec new change "<name>" [--schema "<schema>"]   # only when creating new
```

## The loop

You iterate until every artifact in the required set exists:

```bash
openspec status --change "<name>" --json
```

- `applyRequires` + everything reachable through `artifacts[].requires` = the **required set**. Walk the edges yourself; `status: "done"` on an artifact says its file exists, not that its dependencies do.
- An artifact with `status: "skipped"` is satisfied — never create its files.
- Take the first artifact in the required set whose `requires` are all satisfied and whose file does not exist.

For that artifact:

```bash
openspec instructions <id> --change "<name>" --json
```

Read `instruction` (rules for this artifact type), `template` (structure), `resolvedOutputPath` (where to write; if it is a glob, choose a concrete path inside `changeRoot` and verify it stays inside after resolving symlinks), `dependencies` (artifacts to **re-read from disk** now — the user may have edited them), and `context`.

If `instruction` delegates creation to a skill or command, invoke it only if it can write to `resolvedOutputPath`; otherwise stop and tell the user.

### Experience first

Before grilling — and again before any question whose answer could depend on past failures — search the experience library (read-only; `retro` owns writing, never write here):

```bash
cat openspec/experience/INDEX.md                    # 扫一遍 capability / tags / status 列
ls openspec/experience/exp-*.md 2>/dev/null         # 目前可能为空：没有条目就跳过本节
```

Grep it by the change's terms — capabilities it touches, the technique or pattern it uses, the failure mode it is meant to prevent, e.g.:

```bash
grep -l "<term>" openspec/experience/exp-*.md
```

Read every hit whose `status` is `active`. Then fold the lessons into your questions:

- A lesson that already answers a planned question means the decision is **determined** — state it as an assumption (cite the entry id, e.g. `exp-YYYYMMDD-…`) and don't ask it.
- A lesson that doesn't settle the decision still shapes the options: put it into the option's implication, e.g. `B) … — 经验库 exp-20250101-x 踩过：…，此选项需先排除该坑` — so the user chooses with the fact on the table instead of guessing blind.
- Never claim a lesson from memory: quote it from the file you just read.

### Grill

Before writing, do the read-only discovery `instruction` asks for (inspect relevant code, tests, `openspec list --specs`, `openspec show "<spec-id>" --type spec --json --no-scenarios` for related capabilities). Then list the **decisions this artifact encodes**. For each, in order of impact:

- If the answer is already determined (by code, an existing spec, a dependency artifact, or an earlier answer) — state it as an assumption in one line and move on.
- Otherwise ask. Format:

  > **Q.** <one-sentence question>
  > A) <option> — <what it implies>
  > B) <option> — <what it implies>
  > C) something else

  Wait for the answer. Record it verbatim in your working notes with the question it answers.

Typical decisions by artifact (the `instruction` field decides what actually matters; these are prompts for what to look for, not a checklist to copy):

- **proposal** — Why now? What is explicitly *not* changing? Which capabilities are new vs modified (and is any existing capability a near-duplicate you should reuse instead)? Is this a **BREAKING** change? Does the change need specs at all, or is it `skip_specs` (pure refactor/tooling/docs)?
- **specs** — For each requirement: the observable behavior, the scenario a test could assert, the negative case (what must *not* happen). Is this requirement already covered by an existing spec verbatim?
- **design** — Only if `instruction` says it applies. Approach vs the obvious alternative; what is a Non-Goal; which cross-change decision (if any) belongs in `.harness/decisions/` rather than here.
- **tasks** — Ordering that keeps every task independently verifiable; which tasks are parallel-safe (disjoint write sets); what "done" means for the verification tasks. Tasks are checkboxes only — **never** put `- [ ]` step lists under a task at deeper indentation; OpenSpec counts every indent level.

### Write

Fill `template` with content derived from: the user's answers, your discovery, and the dependency artifacts. Apply `context` and `instruction` as constraints — never copy them into the file. Write to `resolvedOutputPath`. Verify the file exists.

Show one line: `Created <artifact-id>`.

Then validate:

```bash
openspec validate "<name>" [--strict]
```

If validation fails on the artifact you just wrote, fix it before moving on (do not ask the user to fix format — format is your job). If it fails on an artifact you have not written yet because it is missing, that is expected at this stage; continue the loop.

## Finish

When every artifact in the required set is `done` / `skipped` / deliberately skipped (conditional per `instruction`, and you told the user):

```bash
openspec status --change "<name>"
openspec validate "<name>" --strict
```

Then present:

- Change name and `changeRoot`.
- Each artifact created, one line on what the grilling decided for it.
- Any assumptions you made without asking (so the user can veto them).
- Any decisions that were **cross-change** or a **rejected alternative worth remembering** — offer to record them: `node .harness/harness.mjs decisions add --id <kebab> --title "…" --change "<name>" --keywords a,b [--status rejected]` then `decisions index`. Only the user confirms this; do not write decisions unprompted.
- End with: "The plan is ready for review. When you're ready, ask me to apply it (`harness-apply`)."

## Anti-patterns

| Anti-pattern | Do instead |
| --- | --- |
| Asking "what should the proposal say?" | Ask about the decision; write the prose yourself |
| Five questions in one message | One question, wait, next |
| Asking something `git grep` / `openspec show` could answer | Read first, ask only what code cannot tell you |
| Asking without checking the experience library | Grep `openspec/experience/` first; a lesson that answers it is an assumption, not a question |
| Writing design.md from a remembered template | `openspec instructions design --json` every time |
| Gating on `isPlanningComplete` | Walk `artifacts[].requires` yourself; `status` is file-existence only |
| Creating specs for a `skip_specs` change | Respect `status: "skipped"`; never invent a requirement |
| Implementing "since we're here" | Stop at artifacts; apply is a separate request |
