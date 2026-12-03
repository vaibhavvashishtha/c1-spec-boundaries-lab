# Kartly order API v2: what changes for partners

To: ShopNest, QuickBasket, CartCo, Bazaarly, MetroMart, GiftGrid · From: Dev, Kartly API lead · Reviewed by: Priya (bank payments)

## In short

- **v2 is available from 15 December 2026** at `POST /v2/orders`. It makes retries safe: a retried order never
  ships or charges twice.
- **v1 keeps working, unchanged, until 30 June 2027** (23:59:59 UTC). Every v1 reply now carries
  `Deprecation: true`, `Sunset: Wed, 30 Jun 2027 23:59:59 GMT` and a `Link` to `/v2/orders`.
- After 30 June 2027, `POST /orders` stops working. Please move before then.

## What changes in v2

| | v1 (`POST /orders`) | v2 (`POST /v2/orders`) |
|---|---|---|
| Version | `X-Api-Version` header; a missing value was never defined | In the path. No header |
| Retries | A retry creates a second order, shipment and capture | Send `Idempotency-Key`: **required**, one value per purchase, the same on every retry, kept 24 hours |
| Retry of a finished purchase | A new order | `201` with the original order and `Idempotent-Replayed: true` |
| Retry while the first is still running | A new order | `409 REQUEST_IN_PROGRESS` with `Retry-After`: wait, then retry with the same key and body |
| Failures | `400 {"error":"Bad request"}` for everything | `{ code, message, retryable }`: `422 VALIDATION_FAILED`, `409 OUT_OF_STOCK`, `402 PAYMENT_DECLINED`, `422 ADDRESS_UNDELIVERABLE`, `400 UNSUPPORTED_VERSION`, `422 IDEMPOTENCY_KEY_REUSED` |

Decide on `code` and `retryable`, never on `message`. Only `REQUEST_IN_PROGRESS` is retryable as is.

## What each partner should do

- **ShopNest**: you omit the version and expect the latest. Call `/v2/orders` explicitly; a missing version will
  never mean "latest". Send an `Idempotency-Key` per purchase.
- **QuickBasket**: keep your 3 s timeout and your retry. Send the same `Idempotency-Key` on the retry, and honour
  `Retry-After` on a `409`. This is the fix for incident QB-88412.
- **CartCo**: nothing breaks: `/orders` stays v1 until 30 June 2027, so your client keeps working. Plan the move to
  `/v2/orders` before then. A v2 cancel with the same protection is planned next.
- **Bazaarly**: keep sending `X-Request-Id` for your logs if you like, but it is not the key. Use one
  `Idempotency-Key` per purchase across your three retries.
- **MetroMart**: when someone retries a failed order by hand the next morning, reuse the same `Idempotency-Key`.
  Within 24 hours you get the original result instead of a second order.
- **GiftGrid**: **you can remove the 5 s wait before retrying.** On v2, retry at once with the same
  `Idempotency-Key`. If the first attempt is still running you get `409` with `Retry-After`; if it finished, you get
  the original order. Either way nothing is created twice, so the wait no longer protects you from anything.

## Questions

Ask Dev in the partner channel. To try v2 before you switch, every example request is in `requests/`.
