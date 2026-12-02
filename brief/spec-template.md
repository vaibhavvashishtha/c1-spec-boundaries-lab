# OCA-1 spec · Section <A/B/C/D>: <section name>

Authors: <names> · Reviewed with: <the other pair> · Status: draft

## 1. Goal of this step
<One sentence: what is true for the customer when this step succeeds.>

## 2. Preconditions
<What must already be true before this step starts. Each one checkable.>

- …

## 3. Happy path
<Numbered steps, one action each.>

1. …

## 4. Postconditions
<What is true afterwards: data stored, status set, messages sent. Each one checkable.>

- …

## 5. Failure behaviour
<For each thing that can go wrong in this step: what the system does, the status the application ends in, and what the customer sees.>

| What goes wrong | System does | Application status | Customer sees |
|---|---|---|---|
|  |  |  |  |

## 6. Acceptance criteria
<Given / When / Then. Each one names the check that proves it. Ask of each: could a test fail on this?>

- **AC-1:** Given … When … Then … · *Checked by:* <automated test name>
- **AC-2:** 

## 7. Edge cases the brief didn't mention (at least 3)
| # | Edge case | How you found it (input / state / timing / outside system) | Covered by |
|---|---|---|---|
| 1 |  |  | AC-? |

## 8. Decisions a human must own
<Decisions the system must not make on its own. Never give these a default.>

| Decision | Owner (role) | Why it can't be automatic | What the system does meanwhile |
|---|---|---|---|
|  |  |  |  |

## 9. Open questions
<Things you couldn't decide from the brief. Who has to answer each one?>

- …
