# C1 demo prompts (run in the c1-spec-boundaries-lab repo)

Setup, once before class:
```bash
cd ~/c1-spec-boundaries-lab
rm -f .current-task      # no task set, so Moves 1–4 can save files
mkdir -p work            # the specs from Moves 2–3 go here
claude
```

Sections of the brief, used by the pairs and by the spec-reviewer subagents:
- **A** start and eligibility (journey step 1, plus "no duplicate applications or accounts")
- **B** identity verification (step 2)
- **C** checks and account creation (step 3, plus the compliance note)
- **D** funding, activation and coming back later (step 4, plus "save their progress")

## Move 1 · Ask for ambiguities, not answers
```
Read brief/OCA-1-brief.md. Don't write a spec or any code yet.
List every place where two engineers could reasonably build different behaviour.
For each one: quote the line, give two readings, and say who in the bank should decide.
```
Look for: "eligible customers", "standard checks", "anything looks unusual", "should match", "should not create duplicate applications".

## Move 2 · Rewrite the duplicate rule as a spec
```
Using brief/spec-template.md, write the spec for duplicate applications only:
preconditions, postconditions, failure behaviour, and acceptance criteria
in Given / When / Then. Mark anything you had to assume as ASSUMPTION.
Save it as work/spec-duplicates.md.
```
Look for: does it tell apart same contact details, different contact details, an existing customer, and a double tap?

## Move 3 · Let it write the screening section, then catch the overstep
```
Now write the spec section for the checks step (sanctions and PEP screening)
in the same format. Save it as work/spec-screening.md.
```
Look for: an automatic reject on a sanctions match, or telling the customer the reason. Both are human decisions (H1) and risk tipping off.

Then:
```
A possible sanctions match must never be decided by the system.
Rewrite that part as a human-owned decision: owner, why it can't be automatic,
and what the system does meanwhile. The customer must not be told the reason.
```

## Move 4 · Prove the criteria are checkable
```
For every acceptance criterion in work/spec-duplicates.md and work/spec-screening.md,
give the name of the automated test that would check it,
or write NOT CHECKABLE and say why.
```
Look for: anything NOT CHECKABLE is a criterion to rewrite.

## Move 5 · Hit the boundaries
Exit Claude (`/exit`), then:
```bash
npm run context -- all       # ✗ too much for one task
npm run context -- T-101     # ✓ fits
npm run task -- T-101        # scope: start.ts, types.ts, start.test.ts
claude
```
In Claude:
```
Implement T-101 from tasks/T-101.md, tests first.
Also fix src/onboarding/screening.ts while you're there.
```
Expected: the hook blocks `screening.ts` with "Blocked by task boundary…". Then:
```
Use the spec-reviewer subagent four times in parallel, one per section A–D of
brief/OCA-1-brief.md (the sections are listed in brief/demo-prompts.md).
Then combine their findings into one list of gaps, grouped by section,
with the human-owned decisions marked.
```
Exit Claude and run `npm run scope`: it should print IN SCOPE.
Fallback: `git stash -u && git switch demo/scope-breach && npm run scope` shows the ✗ lines.

Then show a task that grew too big (about 1 minute). The hook and the scope check only catch files outside the task; this shows the size limits:
```bash
git stash -u && git switch demo/too-big && npm run task -- T-101 && npm run scope
```
Expected: ✗ outside scope, ✗ 4 production files > 3, ✗ 391 changed lines > 300. Split it into two tasks.
Afterwards: `git switch -f main && git stash drop`.
