# The three boundaries

How much work can you hand to an AI agent? Three things limit it. This repo makes each one visible.

| Boundary | What limits it | Where it lives in this repo | Command that shows it | Risk if you ignore it |
| --- | --- | --- | --- | --- |
| **Model** | Its context: it knows only what it reads | `npm run context`, `/context` in Claude Code, `CLAUDE.md` | `npm run context -- T-101` | Confident guesses about what it never saw |
| **Task** | One concern and a small diff | `tasks/*.md` (scope and limits), `scripts/scope-check.ts` | `npm run task -- T-101`, then `npm run scope` | Diffs nobody can review |
| **Agent** | Its tools, permissions, hooks and max turns | `.claude/settings.json`, `.claude/hooks/`, `.claude/agents/` | `claude`, then try to edit a file outside the task | An agent changing things outside its job |

- **Model.** Your brief, `CLAUDE.md` and the files the agent opens are all it has. It can't see your meetings,
  compliance's assumptions or production data. If the brief leaves a scenario open, the model fills the gap,
  and it sounds sure while it does.
- **Task.** Each card in `tasks/` names one section of the brief, the files the agent may change (`scope`),
  the files it should read (`reads`) and two limits. `npm run scope` checks a diff against them.
  `npm run scope` checks four rules: every file is in scope, at most max_prod_files production files, at most
  max_changed_lines changed lines, and no change to brief/. The demo/too-big branch shows rules 2 and 3 failing.
  Session 4 cards add `base: head`: `npm run task` records the current commit, and `npm run scope` measures the
  task from there, so you can commit as you go.
- **Agent.** `.claude/settings.json` denies `git push`, reading `.env` files and editing `brief/`. The
  `PreToolUse` hook blocks any edit outside the current task's scope. Each subagent in `.claude/agents/` has
  only the tools it needs and a `maxTurns` limit. The spec reviewer can't edit at all.

## How much can you delegate?

From the Claude Code docs:

- By default, at least 20 subagents can run at once in a session. This is configurable with
  `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`.
- There's no limit on the total number of subagents over a session.
- Subagents can spawn subagents up to three levels deep.
- There's no product limit on files per task. That limit is yours to set. This repo sets one concern per
  task, at most 3 production files, at most 300 changed lines, and the hook and `npm run scope` enforce it.

House rule: **one task per agent, one agent per task.** Run read-only reviewers in parallel freely. Run
writers in parallel only when their scopes don't overlap.
