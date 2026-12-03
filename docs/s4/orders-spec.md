# Kartly order API · Phase 1 spec

Approved by: Dev (Kartly API lead) · Reviewed by: Priya (bank payments) · Status: approved, Phase 1

The contract (`contracts/orders.v2.yaml`) must follow this spec. Where the contract and the spec disagree, the spec wins.

## The retry rule (applies to every operation below)

> **A retried submission of the same purchase must return the original result and must not create a second
> order, shipment or capture, however late the retry arrives within 24 hours.**

Partners time out and retry (see `docs/s4/partners.md`). A retry can arrive while the first request is still
being worked on, or hours later. Either way the partner must get one outcome, not two.

---

## Operation 1 · Create order

### Goal
A partner submits a purchase; Kartly confirms it once, ships it once and charges the customer once.

### Preconditions
- The partner is one of the six in `docs/s4/partners.md` and is authenticated.
- The request names the API version it was written for.
- The request carries something that identifies **the purchase**, the same on every retry of it.

### Happy path
1. The partner sends the items, a delivery address and a payment token.
2. Kartly checks the request, the stock and the address.
3. Kartly asks the bank to capture the payment.
4. Kartly creates the order and requests the shipment.
5. Kartly answers `201` with the order.

### Postconditions
- Exactly **one** order exists for the purchase.
- Exactly **one** shipment request and **one** payment capture exist for it.
- Every later retry of the same purchase within 24 hours gets the same order back, marked as a replay.

### Failure behaviour
| What goes wrong | System does | Order created? | Partner should retry? |
|---|---|---|---|
| The request is invalid (a missing field, quantity 0, an unknown SKU) | Rejects it | No | **No.** Fix the request first |
| An item is out of stock | Rejects it | No | **No.** Not with the same request |
| The bank declines the payment | Rejects it; nothing is captured | No | **No.** Ask the customer for another payment method |
| The address is undeliverable | Rejects it | No | **No.** Fix the address first |
| The version is not one Kartly supports | Rejects it | No | **No.** Call a supported version |

Each failure must be distinguishable by the partner without reading a message string.

### Acceptance criteria
- **AC-1:** Given a valid purchase, When the partner submits it, Then one order, one shipment and one capture exist.
  *Checked by:* `requests/01-create-happy.json`; `tests/orders/v1.test.ts` › "creates an order…"
- **AC-2:** Given a purchase whose first request is still running, When the partner retries it, Then no second order,
  shipment or capture is created, and the partner is told the first request is still in progress.
  *Checked by:* `npm run replay -- incident` (1 · 1 · 1)
- **AC-3:** Given a purchase that was created, When the partner retries it with the same body within 24 hours,
  Then the original order is returned, marked as a replay.
  *Checked by:* `requests/08-same-key-same-body.json`
- **AC-4:** Given a purchase that was created, When the partner sends a different body as the same purchase,
  Then it is rejected; nothing is created or changed.
  *Checked by:* `requests/09-same-key-different-body.json`
- **AC-5:** Given each of the five failures above, When it happens, Then the partner gets a distinct, documented
  code and whether to retry.
  *Checked by:* `requests/02` to `requests/06`
- **AC-6:** Given a partner still on v1, When it calls the API, Then the call works as before and the reply says v1
  is deprecated and when it stops.
  *Checked by:* `requests/10-v1-deprecated.json`

---

## Operation 2 · Cancel order

### Goal
A partner cancels an order; the customer is refunded once.

### Preconditions
- The order exists and is not already cancelled.
- The request carries something that identifies **this cancellation**, the same on every retry of it.

### Postconditions
- The order is `CANCELLED`.
- Exactly **one** refund exists for it.
- The retry rule applies: **a retried cancel must not refund twice.**

### Failure behaviour
| What goes wrong | System does | Refund sent? | Partner should retry? |
|---|---|---|---|
| The order doesn't exist | Rejects it | No | **No** |
| The order is already cancelled (by a different cancel) | Rejects it | No | **No** |

### Acceptance criteria
- **AC-7:** Given a confirmed order, When the partner cancels it and retries after a timeout, Then exactly one refund exists.
  *Checked by:* `npm run replay -- cancel` (refunds 1)

---

## Decisions a human must own
| Decision | Owner | Why it can't be automatic |
|---|---|---|
| The date v1 stops working (sunset) | Dev, with each partner | Partners need time to migrate; a wrong date breaks orders |
| What counts as "the same purchase" | Dev | Two real purchases can look alike (same customer, same total) |

## Out of scope for Phase 1
Order changes after creation, partial cancels, split shipments, and partner authentication itself.
