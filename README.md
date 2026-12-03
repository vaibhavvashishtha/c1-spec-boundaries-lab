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

## Session 4 · Spec-to-Contract

Kartly's order API is called by six partners. QuickBasket's client timed out at 3 s and retried, and one purchase
became 2 orders, 2 shipments and 2 payment captures; Priya's payments team captured the duplicate payment. Dev,
Kartly's API lead, wants a v2 contract that makes a retry safe, with the evidence to prove it.

```mermaid
flowchart LR
  subgraph Partners
    SN[ShopNest]
    QB[QuickBasket]
    CC[CartCo]
    BZ[Bazaarly]
    MM[MetroMart]
    GG[GiftGrid]
  end
  SN & QB & CC & BZ & MM & GG --> API[Kartly order API]
  API --> SH[Shipments]
  API --> BP[Bank payments<br/>Priya's team] --> CAP[Captures]
```

Start with [`LAB-S4.md`](LAB-S4.md). Instructors: [`docs/s4/instructor/demo-guide.md`](docs/s4/instructor/demo-guide.md).

| Command | What it does |
| --- | --- |
| `npm run check` | tests and typecheck |
| `npm run contract-check` | static checks on `contracts/orders.v2.yaml` |
| `npm run collection` | sends `requests/*.json` and checks each reply against the v2 contract |
| `npm run replay -- incident` | replays QB-88412: `✗ DOUBLE SHIPMENT` or `✓ NO DOUBLE SHIPMENT` |
| `npm run evidence` | the ship gate: all of the above plus the ADR, then `READY TO SHIP` |
| `npm run task -- T-202` | sets the task; Session 4 cards are measured from the commit where you set them |
| `npm run scope` | checks your changes against the current task's scope and limits |
| `npm run context -- T-202` | how much of the model's context the task needs |

Session 4 branches: `s4/demo-0-start` … `s4/demo-4-adr` (the demo, on cancel), `s4/sample-ai-draft` (a flawed draft
to review) and `s4/solution` (the finished lab). The tag `session3` marks the repo as it was for Session 3.

## What's where

| Path | What |
| --- | --- |
| `brief/` | the OCA-1 brief, the spec template, the demo prompts |
| `src/onboarding/` | start (duplicates), eligibility, eKYC, screening, funding |
| `src/orders/`, `contracts/`, `requests/` | Session 4: Kartly's order API, its contracts and the sample requests |
| `src/fakes/` | in-memory eKYC, sanctions list and application store (no network) |
| `tests/` | a few happy-path tests per module (deliberately thin) |
| `tasks/` | task cards: T-101 to T-104 (Session 3), T-200 to T-205 (Session 4) |
| `scripts/` | `task`, `scope`, `context`, `doctor`, `pin-sonnet` |
| `.claude/` | settings, the task-scope hook, the spec-reviewer and implementer subagents |
