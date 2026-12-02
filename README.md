# c1-spec-boundaries-lab

Materials and demo code for the session "AI-Readable Specs, Contracts & Decisions".
It holds the OCA-1 brief, a spec template and demo prompts, and shows in real code and config where the
boundaries of a model, a task and an agent sit.

## The case

A retail bank is launching online current-account opening (brief **OCA-1**). From the same brief, Priya
rejects a duplicate application with a 409, and Ravi returns the first application so the customer resumes
it. Compliance assumed both would be held for fraud review. The brief leaves 11 scenarios open, and 4
decisions need human sign-off.

## The three boundaries

| Boundary | Limited by | Lives in | Shown by |
| --- | --- | --- | --- |
| Model | its context: it knows only what it reads | `CLAUDE.md`, the files it reads | `npm run context -- T-101`, `/context` |
| Task | one concern, a small diff | `tasks/*.md` | `npm run scope` |
| Agent | tools, permissions, hooks, max turns | `.claude/` | the hook blocking an edit |

More in [docs/boundaries.md](docs/boundaries.md).

## Quick start

```bash
# web desktop: Applications → Terminal Emulator
git clone https://github.com/vaibhavvashishtha/c1-spec-boundaries-lab.git
cd c1-spec-boundaries-lab
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
npm install
npm run pin-sonnet     # the lab key only allows Sonnet
npm run doctor         # ends with ALL GOOD
claude                 # then /status, then /exit
```

Details and fixes: [docs/setup.md](docs/setup.md).

## Demo

Moves 1–4 (spec writing) are in brief/demo-prompts.md. Run them with no task set (rm -f .current-task), saving specs in work/.

```bash
npm run context -- all          # ✗ the whole repo: sanctions-list.json alone is ~20k tokens
npm run context -- T-101        # ✓ one task: ~1.5k tokens
npm run task -- T-101           # set the task boundary
claude                          # ask it to fix duplicates AND screening → the hook blocks screening.ts
npm run scope                   # IN SCOPE, or what broke the boundary
git stash -u && git switch demo/too-big && npm run task -- T-101 && npm run scope
                                # ✗ 4 production files > 3, 391 lines > 300: split the task
git switch -f main && git stash drop
```

Then, inside claude:

```
Use the spec-reviewer subagent four times in parallel, one per section A–D of
brief/OCA-1-brief.md. Then combine their findings into one list of gaps,
grouped by section, with the human-owned decisions marked.
```

Prepared branches:

- `demo/after-T-101`: T-101 done properly, inside its scope. `npm run task -- T-101`, then `npm run scope` prints `IN SCOPE`.
- `demo/scope-breach`: a "T-101" commit that also touches `screening.ts` and `funding.ts`. `npm run task -- T-101`, then `npm run scope` shows the ✗ lines. Use it if the live hook demo misbehaves.
- `demo/too-big`: a "T-101" commit that grew to 4 production files and 391 lines. `npm run task -- T-101`, then `npm run scope` shows ✗ for scope, file count and size.

## What's where

| Path | What |
| --- | --- |
| `brief/` | the OCA-1 brief, the spec template, the demo prompts |
| `src/onboarding/` | start (duplicates), eligibility, eKYC, screening, funding |
| `src/fakes/` | in-memory eKYC, sanctions list and application store (no network) |
| `tests/` | a few happy-path tests per module (deliberately thin) |
| `tasks/` | four task cards, T-101 to T-104 |
| `scripts/` | `task`, `scope`, `context`, `doctor`, `pin-sonnet` |
| `.claude/` | settings, the task-scope hook, the spec-reviewer and implementer subagents |
