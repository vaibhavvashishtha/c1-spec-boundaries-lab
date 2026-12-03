# The six partners and how each calls the order API today

About **15,000 orders a day** in total. Every order also triggers a card payment capture through the bank's
payments team (Priya's team).

| Partner | Orders a day | Sends `X-Api-Version`? | Client timeout | Retries | Notes |
|---|---:|---|---|---|---|
| **ShopNest** | 4,800 | No: **expects the latest version** | 10 s | Once, at once | Upgraded its client when the last field was added; assumes it always gets new fields |
| **QuickBasket** | 3,600 | `1` | **3 s** | Once, at once, **same body** | Incident QB-88412. Kartly sometimes takes over 3 s at peak |
| **CartCo** | 2,700 | No: **expects v1** | 3 s | Once, at once | Its client was written against v1 and breaks on unknown fields. Also cancels orders through the API |
| **Bazaarly** | 1,900 | `1` | 5 s | Up to 3 times, with backoff | Sends a new `X-Request-Id` on every attempt |
| **MetroMart** | 1,200 | `1` | 30 s | Never | Sends orders in a nightly batch; a failure is handled by a person the next morning |
| **GiftGrid** | 800 | `1` | 5 s | Once, **after waiting 5 s** | A workaround: GiftGrid added the 5 s wait after its own duplicate orders, and it slows every retry |

## What this means for a contract change

- **ShopNest and CartCo both omit the version header, and expect different things.** Whatever a missing version
  means, one of them breaks, so a missing version can't keep meaning "whatever we decide later".
- **QuickBasket, CartCo and Bazaarly retry fast.** A retry can arrive while the first request is still running.
- **Bazaarly's `X-Request-Id` is different on every attempt**, so it can't be used to spot a retry.
- **GiftGrid's 5 s wait** can be removed once retries are safe. Tell GiftGrid when.
- **MetroMart never retries**, but a person retries by hand the next morning: hours later, still inside 24 hours.
