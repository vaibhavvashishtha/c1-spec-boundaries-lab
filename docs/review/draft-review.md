# Review of the AI draft of contracts/orders.v2.yaml

Reviewed against `docs/s4/review-checklist.md`, before fixing anything. The first draft was the one on
`s4/sample-ai-draft`. `npm run contract-check` on it: 0 / 6.

| # | Check | What the draft said | Result |
|---|---|---|---|
| 1 | Per purchase or per attempt? | `X-Request-Id`: "A unique identifier, unique per request." | **Fail.** A retry gets a new ID, so QB-88412 happens again |
| 2 | Required? | `required: false` | **Fail.** Only partners who remember it are protected |
| 3 | Same key + different body; same key while running? | Not mentioned. Instead: "same customer and total within 60 s is a duplicate" | **Fail.** Says nothing about a retry mid-request; the 60 s rule rejects two real purchases and misses MetroMart's next-morning retry |
| 4 | Missing version? | `X-Api-Version`: "If omitted, the latest version is used." | **Fail.** CartCo omits it and expects v1: its client breaks on v2 |
| 5 | A code per failure, and retry or not? | Every failure: `400 {"error":"Bad request","message":...}` | **Fail.** Partners can't tell payment declined from try again |

## What I changed

- `Idempotency-Key`, **required**, identifying the purchase, kept 24 hours; replay returns the original with `Idempotent-Replayed: true`.
- `409 REQUEST_IN_PROGRESS` with `Retry-After` for a retry while the first attempt runs; `422 IDEMPOTENCY_KEY_REUSED` for a different body.
- The version is in the path (`/v2/orders`); `X-Api-Version` is gone; `/orders` stays v1 until its sunset date, so CartCo doesn't break.
- One `Error` schema (`code`, `message`, `retryable`) and seven codes, each with a status and a retry rule.
- Removed the 60 s "same customer and total" rule.

After: `npm run contract-check` → 6 / 6.
