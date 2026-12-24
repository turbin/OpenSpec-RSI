---
name: harness-apply
description: Apply an OpenSpec change through the .harness control plane on top of superpowers subagent-driven-development. Use when the user says "harness apply", "apply this change", "run the plan through SDD", or asks to resume/recover an interrupted apply run.
disable-model-invocation: true
argument-hint: <change-name> [resume|recover]
metadata:
  internal: true
---

# Apply an OpenSpec change via .harness + SDD

You are the **controller**. You do not implement; you dispatch, review, and keep the ledger. Quality mechanics (fresh implementer per task, task review, fix loop, final review) come from `superpowers:subagent-driven-development` — **load that skill now** and follow it for everything it covers. This skill adds only what SDD lacks for an OpenSpec change: a brief generated from OpenSpec context, a git-verified ledger, and recovery that trusts git over recollection.

**Division of labor (do not duplicate):**

| Concern | Owner |
| --- | --- |
| Implementer / reviewer prompts, review package, fix loop, final review | `superpowers:subagent-driven-development` |
| Task brief from `tasks.md` + specs + design | `harness.mjs brief` (replaces `task-brief`, which only parses `## Task N:` headings) |
| Ledger (`progress.json` authority, `progress.md` projection), task status, base/head | `harness.mjs task …` |
| Marking `tasks.md` checkboxes | **you**, the controller — single writer; subagents never edit it |
| Recovery after interruption | `harness.mjs recover` (git-verified) |

## Preconditions

1. `node .harness/harness.mjs doctor --json` → every check `ok`. If superpowers or openspec is missing, stop and report; there is no degraded mode.
2. The change's required artifacts all exist: `openspec status --change "<name>" --json` → every artifact reachable from `applyRequires` via `requires` is `done` or `skipped`. If not, plan first (`grill-me` / `openspec-propose`).
3. You are on a feature branch, not `main`/`master` (SDD's branch guard). `tasks.md` is the plan SDD executes; point SDD's `PLAN_FILE` at `openspec/changes/<name>/tasks.md` so its workspace and review scripts bind to this change.

## Start or resume

```bash
node .harness/harness.mjs init --change "<name>"      # first run
node .harness/harness.mjs status                       # every later session, first thing
node .harness/harness.mjs recover                      # if any task is in_progress / needs_review / needs_confirm
```

`recover` trusts git (decision Q17-B). Its `findings[].kind` map to actions:

| `kind` | Meaning | Your action |
| --- | --- | --- |
| `in-progress-dead` | implementer died, tree clean → task is back to `pending` | re-dispatch with a fresh brief |
| `in-progress-dirty` | implementer died, uncommitted work → task is `needs_confirm`, `blocked: true` | **stop**; see below |
| `needs-confirm` | a task is still awaiting a ruling | **stop**; see below |
| `done-commit-missing` | a "done" task's `base..head` is not on this branch → back to `pending` | tell the user before redoing — the work may exist on another branch |
| `done-unchecked` | ledger says `done` but the `tasks.md` checkbox is unticked (informational; nothing is changed) | tick that line yourself — you are the single writer of `tasks.md` |

When `blocked` is true, **stop**. Show the user the dirty files and ask. Record the ruling with `task confirm <id> --keep` (keep the uncommitted work, continue this task) or `--discard` (back to `pending`, redo). Never decide this yourself.

Then `sync` so the ledger's task list matches `tasks.md`:

```bash
node .harness/harness.mjs sync
```

## The per-task loop

Repeat for the first task whose status is `pending`, until none remain:

1. **Brief.**
   ```bash
   node .harness/harness.mjs brief <task-id>
   ```
   Prints `.harness/runs/<run-id>/task-<id>-brief.md`: the task line verbatim, the spec scenarios it must satisfy, the design sections that bind it, and global constraints. This is the `BRIEF_FILE` SDD's implementer template reads.

2. **Start** (records `base = HEAD`, `attempts + 1`):
   ```bash
   node .harness/harness.mjs task start <task-id> --session <agent-id-if-known>
   ```

3. **Dispatch** the implementer exactly as SDD describes (model per its Model Selection; the no-subagents contract; report file under the SDD workspace). The dispatch carries `BRIEF_FILE` from step 1 and the global constraints from the brief's section 4.

4. **Handle the report** per SDD (`handling-reports.md`). For any status other than DONE you will re-dispatch; record what changed:
   ```bash
   node .harness/harness.mjs note "<what you provided / changed before re-dispatch>" --task <task-id>
   ```
   If you rule on a wrong plan, ledger the ruling with `note` and, if it is a cross-change decision, offer `decisions add`.

5. **Review** per SDD: `review-package`, task reviewer with the three paths + constraints. Then:
   ```bash
   node .harness/harness.mjs task review <task-id> --head <HEAD>
   ```
   Fix loop rounds follow SDD's `fix-loop.md`; each round, `note` the round and the finding class. `task review → task start` (fix round) keeps the original `base`, so the ledger range covers every commit of the task.

6. **Complete** — only when review is clean or every open finding is parked with a ruling at the cap (SDD's breaker):
   ```bash
   node .harness/harness.mjs task complete <task-id> --head <HEAD> [--rounds N] [--parked "finding;finding"]
   ```
   `complete` refuses a `head` that is not on the current branch. Then mark the checkbox in `tasks.md` yourself (you are the single writer), using the task's `line` from the ledger so you edit the right line — never a text search that could hit a near-duplicate.

7. `note` a one-line summary of what the task delivered and what the next task should know. Move on without asking "should I continue?" — the user asked for the change to be applied.

**Never dispatch two implementers in parallel.** (SDD's rule; it stands here.)

## Finish

When `status` shows every task `done`:

```bash
node .harness/harness.mjs note "all tasks done; entering final review"
openspec validate "<name>" --strict
```

Run SDD's final review on the whole branch (`base` from the ledger's Current section → `HEAD`). Fix-loop it like a task. Then:

```bash
node .harness/harness.mjs note "final review clean"
openspec status --change "<name>"
```

Present: tasks completed (from `progress.md` "Recently completed"), parked findings with rulings, the final-review verdict. Do **not** archive — archiving is the user's call and may have its own gate (e.g. `tdd-e2e`).

## Anti-patterns

| Anti-pattern | Do instead |
| --- | --- |
| Letting a subagent tick `tasks.md` | Controller is the single writer; line-anchored edits from the ledger |
| Trusting a subagent's "I'm done" | `task complete` requires a reviewed `--head` on the branch |
| `in_progress → done` directly | Must pass through `task review`; the CLI rejects the shortcut |
| Re-dispatching a `needs_confirm` task | `recover` blocked you on purpose; get a human ruling first |
| Re-implementing review/fix-loop prompts | Load `superpowers:subagent-driven-development`; it owns those |
| Running `git clean -fdx` to "reset" | It destroys the SDD workspace (rulings, parked minors are not in git); use `task confirm --discard` instead |
