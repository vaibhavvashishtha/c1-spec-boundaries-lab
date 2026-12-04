# Reviewing an AI-drafted contract: six checks

Go through these against the draft, one line each in `docs/review/draft-review.md`: the check, what the draft
says (quote it), and pass or fail. Then run `npm run contract-check` and compare.

1. **Is the idempotency key per purchase or per attempt?**
   *Why:* a key that changes on every attempt ("unique per request") is new on the retry, so the retry looks like a new order.
2. **Is it required?**
   *Why:* an optional key protects only the partners who remember to send it; QuickBasket's retry would still double-ship.
3. **What happens with the same key and a different body, or the same key while the first request is still running?**
   *Why:* those are the two cases a happy-path draft forgets: one hides a partner bug, the other is exactly incident QB-88412.
4. **What does a missing version mean, and does it break any partner in `docs/s4/partners.md`?**
   *Why:* ShopNest and CartCo both omit the version and expect different things, so "if omitted, latest" breaks CartCo.
5. **Does each failure have its own code, and does it say whether to retry?**
   *Why:* a partner that can't tell "payment declined" from "try again" either gives up too early or charges twice.
6. **When a retry arrives while the first request is still running, does the 409 say when to try again?** | must contain: Retry-After
   *Why:* without a Retry-After, QuickBasket either retries at once and hits the same 409 again, or gives up on an order that is about to succeed.

**Adding a check.** Number it after the last one and end its line with a rule after a `|`; `npm run contract-check` then runs it too.
Rules (text ignores case): `must contain: <text>`, `must not contain: <text>`, `must match: /<regex>/`, or `path: <a.b.c>` (that key exists in the YAML, for example `paths./v2/orders.post.responses.409`). An item without a rule is for people only.
