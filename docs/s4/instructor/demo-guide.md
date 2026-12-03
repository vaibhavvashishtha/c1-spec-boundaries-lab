# Session 4 demo guide (instructor)

The demo does the five moves on **cancel** (task T-200, CartCo's double refund); the lab does them on **create**
(QB-88412). That way the demo shows the method without giving away the lab's answer.

Run everything from the repo folder. Every move has a prepared branch, so if a live run goes wrong or runs long,
say "here's the run I recorded earlier" and switch to it.

**Before class:** `npm install`, `npm run doctor` (ALL GOOD), `git switch main`, `git status` shows nothing.

> Branch names follow `-C live-s4` with a **space**: `git switch -C live-s4 s4/demo-0-start`.
> If a switch is refused because of local changes: `git stash -u`, or `git switch -f main` to throw them away.

| Move | Branch | What it adds |
|---|---|---|
| 1 · Context | `s4/demo-0-start` | The "Session 4 · Kartly order API" section in `CLAUDE.md` |
| 2 · Draft | `s4/demo-1-draft` | `contracts/cancel.v2.yaml`: a recorded AI draft with the typical mistakes |
| 3 · Review, 4 · Replay (red) | `s4/demo-2-replay-red` | That draft implemented as written |
| 4 · Replay (green) | `s4/demo-3-corrected` | The corrected contract and implementation |
| 5 · Record | `s4/demo-4-adr` | `docs/adr/ADR-000-cancel.md`, filled in |

---

## Move 1 · Context (4 min)

```bash
git switch -C live-s4 s4/demo-0-start
npm run replay -- cancel
```

Expected, at the end: `refunds 2   ✗ DOUBLE REFUND`. CartCo cancelled once, timed out at 3 s, retried, and
the customer was refunded twice.

Open `CLAUDE.md` and scroll to "Session 4 · Kartly order API". Point at the retry rule (copied word for word from
the spec), the partners' habits, "never use a per-request ID as an idempotency key", and "done = npm run evidence passes".

**Say:** "The assistant only knows what's in this file and what it reads. The retry rule is here word for word, because
it's the one rule that decides whether CartCo's customer gets refunded once or twice."

## Move 2 · Draft (5 min)

```bash
npm run task -- T-200
claude
```

Plan mode (Shift+Tab), then:

```
Read docs/s4/orders-spec.md, docs/s4/partners.md and CLAUDE.md.
Draft contracts/cancel.v2.yaml: an OpenAPI 3.1 contract for POST /v2/orders/{orderId}/cancel
that meets every acceptance criterion for cancel in the spec.
Don't change any code yet. List anything you had to assume.
```

If the live draft is good, or takes too long: `/exit`, then `git switch -f s4/demo-1-draft` and open
`contracts/cancel.v2.yaml`.

**Say:** "It looks finished. It has a schema, examples and descriptions. Now we check it against the spec, not against how it looks."

## Move 3 · Review (6 min)

Open `docs/s4/review-checklist.md` next to `contracts/cancel.v2.yaml` (on `s4/demo-1-draft`). Point at:

1. `X-Request-Id`: "a unique identifier, unique per request". A retry gets a new one, so it can't spot a retry.
2. It is `required: false`.
3. Nothing about the same ID with a different body, or while the first cancel is still running.
4. "If omitted, the latest version is used". CartCo omits the version and expects v1.
5. Every failure is a generic `400`.

**Say:** "Five checks, five misses. None of them would fail a happy-path test."

## Move 4 · Replay (7 min)

The draft, implemented exactly as written:

```bash
git switch -f s4/demo-2-replay-red
npm run replay -- cancel
```

Expected:

```
Replaying the cancel incident: CartCo cancels CC-20931, using v2 (POST /v2/orders/CC-20931/cancel)
  …
refunds 2   ✗ DOUBLE REFUND
```

**Say:** "It used v2, it sent an ID on every request, and it still refunded twice, because each attempt had a new ID."

The corrected contract (a required per-cancel `Idempotency-Key`, the version in the path, specific errors) and its code:

```bash
git switch -f s4/demo-3-corrected
git diff s4/demo-1-draft -- contracts/
npm run replay -- cancel
npm run task -- T-200 && npm run scope
```

Expected: the timeline shows `← 409 REQUEST_IN_PROGRESS`, a wait for `Retry-After`, then
`← 200 (Idempotent-Replayed: true)`, and `refunds 1   ✓ NO DOUBLE REFUND`.
The scope check measures from the commit where you set the task, so here it shows nothing changed: `IN SCOPE`.

**Say:** "Same client, same timeout. The difference is one header whose meaning is 'this cancellation', not 'this attempt'."

## Move 5 · Record (5 min)

```bash
git switch -f s4/demo-4-adr
```

Open `docs/adr/ADR-000-cancel.md`. Point at "Alternatives rejected" (keep `X-Request-Id`; "already cancelled" as
the only guard) and "Evidence" (the replay output, red then green). Dev approves; Priya reviews.

**Say:** "In six months nobody will remember why the key is required. This file is the answer, with the proof attached."

---

## Fallbacks and reset

| If… | Do this |
|---|---|
| a switch is refused | `git stash -u`, or `git switch -f <branch>` to discard local changes |
| the live draft is already perfect | use `s4/demo-1-draft`: "here's a typical first draft" |
| the replay hangs | Ctrl+C; it is in-process, nothing to clean up |

Back to a clean state after the demo:

```bash
git switch -f main && git branch -D live-s4
rm -f .current-task
```

## Lab support

- A learner whose assistant drafted something unusual can review the prepared draft: `git switch -c review-sample s4/sample-ai-draft`.
- The finished lab is `s4/solution` (one commit per task). `npm run evidence` there ends with `READY TO SHIP`.
- `npm run replay -- cancel` on `s4/solution` still shows `refunds 2 ✗`: the lab only fixes create. Cancel is the demo.
