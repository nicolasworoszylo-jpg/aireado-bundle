# Payments + discount codes - ready to plug in (Polar OR Stripe)

Aireado / ai-layer can sell Pro/Team through **either Polar or Stripe**. Both
issue the same offline AIL1 license key on a paid order. Pick one, set the env
vars, point the webhook - that is the whole wiring. Zero standing infra: Vercel
free tier hosts the webhook, the license is verified locally.

## Flow (identical for both)

```
Buyer checks out (Polar or Stripe)  ->  provider sends a webhook
  ->  /api/<provider>-webhook (Vercel) verifies the signature
  ->  maps the purchase to a tier  ->  signs an AIL1 key  ->  emails it (Resend)
  ->  buyer runs: ai-layer license activate AIL1...
```

## Option A - Polar (Merchant of Record; it handles VAT/tax for you)

1. Create products **Pro** ($49, one site, full fix engine + client-ready report) and
   **Agency** ($199, unlimited client sites + white-label + competitor comparison + resell rights)
   in Polar. Both map to license tiers `pro` / `team`. Each purchase includes 1 year of
   updates; the offline key never expires (buy once, keep using forever).
2. Webhook endpoint: `https://ai-layer.dev/api/polar-webhook`, event `order.paid`.
3. Vercel env:
   | Var | Value |
   |---|---|
   | `POLAR_WEBHOOK_SECRET` | the `whsec_...` from Polar |
   | `AI_LAYER_SIGNING_KEY` | contents of `~/.ai-layer-signing/private.pem` |
   | `POLAR_PRODUCT_MAP` | optional `{"<product_id>":"pro","<id2>":"team"}` |
   | `RESEND_API_KEY` | optional, to email the key |

## Option B - Stripe (cheaper fees; YOU are the merchant of record for VAT)

1. Create two Payment Links (or Prices) for Pro and Team. On each Price set
   **metadata `tier` = `pro` / `team`** (most reliable mapping).
2. Add a webhook endpoint `https://ai-layer.dev/api/stripe-webhook`, event
   `checkout.session.completed`.
3. Vercel env:
   | Var | Value |
   |---|---|
   | `STRIPE_WEBHOOK_SECRET` | the `whsec_...` from the Stripe endpoint |
   | `AI_LAYER_SIGNING_KEY` | contents of `~/.ai-layer-signing/private.pem` |
   | `STRIPE_AMOUNT_MAP` | fallback `{"4900":"pro","19900":"team"}` (cents) |
   | `RESEND_API_KEY` | optional, to email the key |

**Polar vs Stripe:** Polar takes ~4% + $0.40 but files your VAT/sales tax
worldwide (almost no admin). Stripe takes ~2.9% + $0.30 but you owe the tax
compliance yourself (EU OSS/VAT etc.). Solo + global digital goods -> Polar is
usually less hassle; if you already run Stripe and handle tax, Stripe is cheaper.

## Discount codes

Two independent mechanisms:

### 1. Provider coupons (for paid % / fixed discounts)
Create coupons in **Polar** (Discounts) or **Stripe** (Coupons / Promotion
codes). The buyer enters the code at checkout; the provider applies it. Our
webhook still fires on the (discounted, even $0) paid order and issues the
license - **nothing to change in code.** Surface it on the site with a line like
"Have a discount code? Apply it at checkout."

### 2. Self-issued promo codes (launch comps, partners) - `promos.json`
For codes we fully control (free Pro for Show HN, partner Team comps), keep a
registry (copy `promos.sample.json` -> `promos.json`, gitignored):

```json
{
  "LAUNCH-PRO-FREE": { "kind": "comp", "tier": "pro", "maxUses": 50 },
  "PARTNER-TEAM":    { "kind": "comp", "tier": "team", "maxUses": 5 },
  "EARLYBIRD30":     { "kind": "percent", "value": 30 }
}
```
- `comp` -> grant a free license of that tier. Two ways to honor it: create a
  100%-off provider coupon with the same code (recommended, keeps one checkout
  flow), **or** issue a key by hand:
  `node scripts/sign-license.mjs --email=x --tier=pro`.
- `percent` -> mirror the same code as a provider coupon; the value here is just
  the source of truth / documentation.

`validatePromo()` (`scripts/lib/promo.mjs`, unit-tested) enforces expiry and
`maxUses` if you later add a self-serve redeem endpoint.

## Test before go-live
- `npm test` covers signature verification (Polar + Stripe), tier mapping,
  license issuance round-trip, and promo validation.
- Use the provider's "send test event" on the webhook, or a $0 test purchase,
  and confirm the Vercel function logs `{ ok: true, tier }`.
