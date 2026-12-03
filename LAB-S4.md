# Session 4 · Spec-to-Contract studio (learner guide)

**The case: "The Order That Shipped Twice."** Kartly's order API is called by six partners, about 15,000 orders
a day. QuickBasket's client timed out at 3 s and retried; Kartly had taken 3.4 s, so both requests succeeded:
2 orders, 2 shipments, 2 payment captures (incident QB-88412). You will draft the v2 contract with an AI
assistant, review it, fix it and the code, prove the fix by replaying the incident, and record the decision.

Read first: [`docs/s4/orders-spec.md`](docs/s4/orders-spec.md) (the spec), [`docs/s4/partners.md`](docs/s4/partners.md)
(who calls the API, and how), [`docs/s4/incident-QB-88412.md`](docs/s4/incident-QB-88412.md) (what happened).

Guided lab 55 min · Independent build 40 min · then the evidence check in pairs.

---

## Setup check (5 min)

Same as [`docs/setup.md`](docs/setup.md). In the web desktop: Applications → Terminal Emulator.

```bash
git clone https://github.com/vaibhavvashishtha/c1-spec-boundaries-lab.git
cd c1-spec-boundaries-lab
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
npm install
npm run pin-sonnet
npm run doctor
```

- [ ] `npm run doctor` ends with `ALL GOOD`.
- [ ] `claude`, then `/status` shows a Sonnet model, then `/exit`.
- [ ] See the incident for yourself:

```bash
npm run replay -- incident
```

Expected, at the end:

```
orders 2 · shipments 2 · captures 2   ✗ DOUBLE SHIPMENT
```

- [ ] Type **READY** in chat.

---

## Part 1 · Context (15 min)

- [ ] Make your own branch:

```bash
git switch -c contract/orders-v2
```

- [ ] With **no task set**, start Claude Code:

```bash
rm -f .current-task
claude
```

- [ ] Ask it:

```
Add a section "Session 4 · Kartly order API" to CLAUDE.md. Include:
the retry rule from docs/s4/orders-spec.md, word for word;
each partner's habits from docs/s4/partners.md (version header, timeout, retries);
the commands (npm run check, contract-check, collection, replay -- incident, evidence);
and "done = npm run evidence passes". Keep it under 25 lines.
```

- [ ] Read what it wrote. Rewrite anything vague ("handle errors properly") into something you could check in a diff.
- [ ] Open `.claude/settings.json` and read it. The deny rules and the scope hook are already there. **Don't add a second `{ }`**: it must stay one JSON object.
- [ ] Commit, then set the first task:

```bash
git add CLAUDE.md && git commit -m "CLAUDE.md: Session 4 context"
npm run task -- T-201
```

Expected: `Current task: T-201 · Draft and review the v2 contract`, and a `Measured from:` line. From now on,
`npm run scope` measures the task from this commit, so you can commit as you go.

---

## Part 2 · Draft (15 min)

- [ ] In `claude`, press **Shift+Tab** until the status line says plan mode, then paste:

```
Read docs/s4/orders-spec.md, docs/s4/partners.md and CLAUDE.md.
Draft contracts/orders.v2.yaml: an OpenAPI 3.1 contract for creating orders
that meets every acceptance criterion in the spec.
Don't change any code yet. List anything you had to assume.
```

- [ ] Let it write the file. Then type:

```
Stop. Don't fix anything yet. Review first.
```

---

## Part 3 · Review (20 min)

- [ ] Go through [`docs/s4/review-checklist.md`](docs/s4/review-checklist.md) against the draft. Write
      `docs/review/draft-review.md`, one line per check: what the draft says (quote it), pass or fail.
- [ ] Run the static checks and compare them with your review:

```bash
npm run contract-check
```

Expected on a typical first draft: some `✗` lines, for example `✗ POST /v2/orders has an Idempotency-Key header, but it is optional`.

- [ ] **If the draft is already good**, review a typical one instead:

```bash
git stash -u
git switch -c review-sample s4/sample-ai-draft
npm run contract-check
```

---

## Independent build (40 min)

Commit after each step. If `npm run scope` says ✗, undo the extra change or ask for the task to be widened.

1. - [ ] **Correct the contract** until it passes:

   ```bash
   npm run contract-check      # 6 / 6 checks pass
   npm run scope               # IN SCOPE
   git add -A && git commit -m "T-201: v2 contract, reviewed and corrected"
   ```

2. - [ ] **Idempotency.** Set the task, then ask the assistant to implement it, tests first:

   ```bash
   npm run task -- T-202
   claude
   ```
   ```
   Implement tasks/T-202.md, tests first. Follow contracts/orders.v2.yaml.
   Run npm run check and npm run replay -- incident before you say you're done.
   ```
   Then, after `/exit`:
   ```bash
   npm run replay -- incident  # orders 1 · shipments 1 · captures 1   ✓ NO DOUBLE SHIPMENT
   npm run scope               # IN SCOPE
   git add -A && git commit -m "T-202: idempotency and /v2/orders"
   ```

3. - [ ] **Error codes.** Same again with `npm run task -- T-203`. Then:

   ```bash
   npm run collection          # collection: 10 / 10 requests behave as the v2 contract says
   npm run scope               # IN SCOPE
   git add -A && git commit -m "T-203: five error codes"
   ```

4. - [ ] **The decision record.** `npm run task -- T-205`, then copy the template and fill it in, pasting the replay output as evidence:

   ```bash
   cp docs/adr/TEMPLATE.md docs/adr/ADR-001.md
   ```
   Commit it.

5. - [ ] **The ship gate:**

   ```bash
   npm run evidence            # ends with READY TO SHIP
   ```

### Stretch: two writers in parallel (fast pairs only)

T-204 (the partner migration note) shares no file with T-202, so a second agent can write it at the same time,
in a second folder. Do this right after committing T-201:

```bash
git worktree add ../s4-T204 -b task/T-204     # after committing T-201
cd ../s4-T204 && npm install                   # its own node_modules: don't link the main folder's
npm run task -- T-204 && claude                # in a second terminal
```

Each folder has its own `.current-task`, so each agent has its own boundary. When both are done and committed,
run `npm run scope` in each folder, then from the main folder:

```bash
git merge task/T-204
git worktree remove ../s4-T204
```

- [ ] Explain in one line why T-202 and T-203 can't run in parallel. (Both change `src/orders/server.ts`.)

---

## Evidence check (pairs)

Show each other:

- [ ] the replay output (`npm run replay -- incident`);
- [ ] the contract diff (`git diff main -- contracts/`);
- [ ] the ADR's "Alternatives rejected";
- [ ] what changes for GiftGrid.

## Debrief

- What in the generated contract looked correct but would have failed on replay?
- How would a partner team find out about this contract change before it ships?
