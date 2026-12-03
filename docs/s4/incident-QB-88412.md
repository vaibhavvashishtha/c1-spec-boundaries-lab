# Incident QB-88412 · "The order that shipped twice"

Severity: high (customer charged twice) · Raised by: QuickBasket finance · Owner: Dev (Kartly API lead)

## Timeline (all times IST, on a weekday evening peak)

| Time | Who | What happened |
|---|---|---|
| 19:42:07.120 | QuickBasket | Submits order `QB-88412`: a kettle and two packs of tea. `POST /orders`, `X-Api-Version: 1` |
| 19:42:07.130 | Kartly | Starts the order. Asks the bank to capture the payment; the bank is slow at peak |
| 19:42:10.120 | QuickBasket | Its client times out at **3 s** and gives up on the first request |
| 19:42:10.121 | QuickBasket | Retries at once, with **the same body** |
| 19:42:10.160 | Kartly | Second request: order `KRT-58213` created, shipment requested, payment captured |
| 19:42:10.170 | QuickBasket | Gets `201` for the retry and records order `KRT-58213` |
| 19:42:10.530 | Kartly | First request finishes after **3.4 s**: order `KRT-58212` created, shipment requested, payment captured |
| next day | Warehouse | Two parcels leave for the same address |
| +3 days | Customer | Receives two kettles; sees two charges; asks QuickBasket for a refund |
| +6 days | QuickBasket finance | Can't match the second charge to any order it knows; escalates a disputed refund to Kartly's account manager |

**Result: 2 orders, 2 shipments, 2 payment captures** for one purchase.

## Why it happened: four problems in today's contract (`contracts/orders.v1.yaml`)

1. **No idempotency key.** Nothing in the request says "this is the same purchase as before", so Kartly can't tell
   a retry from a new order.
2. **`X-Api-Version` has no defined missing value.** ShopNest omits it and expects the latest version; CartCo omits
   it and expects v1. Any change to the default breaks one of them.
3. **Every failure is `400 {"error":"Bad request","message":"..."}`.** Validation, out of stock, payment declined,
   undeliverable address and unsupported version all look the same, so partners can't decide whether to retry.
4. **Partners work around it.** GiftGrid waits 5 s before any retry, which hides the problem for GiftGrid and slows
   every one of its customers.

## Try it

```bash
npm run replay -- incident
```

The replay plays QuickBasket's client (3 s timeout, one retry with the same body) against the code in this folder
and counts orders, shipments and captures. Today it ends with `✗ DOUBLE SHIPMENT`.
