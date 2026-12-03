# ADR-000: Require an Idempotency-Key on v2 cancel

## Status
Accepted · 3 December 2026

## Context
CartCo cancelled order CC-20931, timed out at 3 s and retried at once with the same body
(`docs/s4/partners.md`). The first cancel was still running, so Kartly refunded the customer twice. The spec's
retry rule (`docs/s4/orders-spec.md`) says a retry must return the original result and create nothing new
within 24 hours. That covers refunds as much as orders. CartCo also omits the version and expects v1.

The first draft of the v2 contract (`s4/demo-1-draft`) de-duplicated on `X-Request-Id`, "unique per request",
made it optional, used the latest version when none was given, and answered every failure with a generic 400.
Implemented as written, the replay still refunded twice.

## Decision
`POST /v2/orders/{orderId}/cancel` (`contracts/cancel.v2.yaml`, `src/orders/server.ts`, `src/orders/orders.ts`)
requires an `Idempotency-Key` that identifies the cancellation, kept 24 hours. The same key returns the original
result with `Idempotent-Replayed: true` and no second refund; a retry while the first is running gets
`409 REQUEST_IN_PROGRESS` with `Retry-After`; the same key for another order gets `422 IDEMPOTENCY_KEY_REUSED`.
The version is in the path; v1 cancel is unchanged. Failures are `{ code, message, retryable }`.

## Alternatives rejected

- Keep `X-Request-Id` as the de-duplication key: rejected. It identifies one attempt, so every retry carries a
  new one and looks new. The replay below shows the double refund it allows.
- Rely on "already cancelled" as the only guard: rejected. The status changes only when the first cancel
  finishes, so a retry that arrives while it is still running passes the check and refunds again. It also turns
  a harmless retry into an error, so the partner can't tell "done" from "failed".

## Consequences
A retried cancel never refunds twice. CartCo, QuickBasket and the others must send one key per cancellation and
handle `409` with `Retry-After`. CartCo can stay on v1 until the sunset; nothing it calls changes.

## Evidence

Before (the draft, `s4/demo-2-replay-red`):

```
$ npm run replay -- cancel
Replaying the cancel incident: CartCo cancels CC-20931, using v2 (POST /v2/orders/CC-20931/cancel)
   0.01 s  CartCo       → POST /v2/orders/CC-20931/cancel
   3.02 s  CartCo       timed out after 3 s
   3.02 s  CartCo       retrying with the same body
   3.02 s  CartCo       → POST /v2/orders/CC-20931/cancel
   3.03 s  Kartly       order CC-20931 cancelled · refund sent
   3.03 s  CartCo       ← 200
   3.42 s  Kartly       order CC-20931 cancelled · refund sent
refunds 2   ✗ DOUBLE REFUND
```

After (this decision, `s4/demo-3-corrected`):

```
$ npm run replay -- cancel
Replaying the cancel incident: CartCo cancels CC-20931, using v2 (POST /v2/orders/CC-20931/cancel)
   0.01 s  CartCo       → POST /v2/orders/CC-20931/cancel
   3.02 s  CartCo       timed out after 3 s
   3.02 s  CartCo       retrying with the same body
   3.02 s  CartCo       → POST /v2/orders/CC-20931/cancel
   3.03 s  CartCo       ← 409 REQUEST_IN_PROGRESS
   3.03 s  CartCo       waiting 1 s (Retry-After), then retrying
   3.42 s  Kartly       order CC-20931 cancelled · refund sent
   4.03 s  CartCo       → POST /v2/orders/CC-20931/cancel
   4.04 s  Kartly       replayed cancel of CC-20931 for Idempotency-Key cartco-cancel-20931: no new refund
   4.04 s  CartCo       ← 200 (Idempotent-Replayed: true)
refunds 1   ✓ NO DOUBLE REFUND

$ npm run check
Tests  14 passed (14)
```

## Residual risk
Keys are kept in memory, so a restart loses them; production needs a shared store with a 24-hour expiry. A
partner that sends a new key per attempt is not protected; alert on two refunds for one order.

## Approved by
Dev, Kartly API lead, 3 December 2026 · Reviewed by: Priya, bank payments
