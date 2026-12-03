# CLAUDE.md

Demo repo for "AI-Readable Specs, Contracts & Decisions". Online current-account opening for a retail
bank (OCA-1). Node 22, TypeScript run with `tsx`, vitest. No database, no server.

- The business brief is `brief/OCA-1-brief.md`. Never edit anything in `brief/`.
- Work on one task card at a time. Run `npm run task -- <id>` first; change only the files in its `scope:`.
- Before you finish: `npm test` and `npm run scope` must pass.
- Fraud, compliance, PEP and KYC-review outcomes are human decisions. Send them to the matching
  `PENDING_*` status; never pick a default.
- If the brief doesn't answer a question, stop and ask. Don't guess.
- Amounts are integers in paise. Imports use `.js` suffixes.

## Session 4 · Kartly order API

Kartly's order API (`src/orders/`), called by six partners. The spec is `docs/s4/orders-spec.md`; the contract
is `contracts/orders.v2.yaml`. Here there *is* a server: `node:http`, no framework, no database.

- **The retry rule (from the spec, word for word):** "A retried submission of the same purchase must return the
  original result and must not create a second order, shipment or capture, however late the retry arrives within 24 hours."
- **Partners** (`docs/s4/partners.md`): QuickBasket and CartCo time out at 3 s and retry at once with the same body;
  Bazaarly sends a new `X-Request-Id` on every attempt; GiftGrid waits 5 s before a retry; ShopNest omits the version
  and expects the latest, CartCo omits it and expects v1; MetroMart retries by hand the next morning.
- **Never use a per-request ID as an idempotency key.** The key identifies the purchase (or the cancellation), so
  every retry of it sends the same key.
- The version is in the path (`/v2/...`). `/orders` stays v1 until its sunset date; never change what v1 returns.
- Every v2 failure has its own code and says whether to retry: `{ code, message, retryable }`.
- Commands: `npm run check`, `npm run contract-check`, `npm run collection`, `npm run replay -- incident`,
  `npm run scope` after each task.
- **Done = `npm run evidence` passes** (it ends with READY TO SHIP).
