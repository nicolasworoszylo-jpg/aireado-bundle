# Selling ai-layer Pro/Team through Polar (zero standing cost)

This wires real purchases to automatic license-key delivery, with no server you
pay for: Polar is the Merchant of Record (it handles checkout, VAT and refunds and
takes a cut only on a sale), Vercel hosts the webhook on its free tier, and an
optional Resend free tier emails the key.

## How the money flows

```
Buyer clicks "Buy Pro" on ai-layer.dev
  -> Polar checkout (Polar handles payment + tax)
  -> Polar sends order.paid webhook
  -> /api/polar-webhook (Vercel) verifies signature, signs an offline AIL1 key
  -> key emailed to buyer (Resend) and/or shown by Polar
  -> buyer runs: ai-layer license activate AIL1...
```

The key is an Ed25519-signed token verified locally by the CLI. There is no
license server to run or pay for.

## One-time setup

### 1. Create the products in Polar
- Create an organization, e.g. `ai-layer`.
- Add product **Pro** - one-time, $49. Note its product id.
- Add product **Team** - one-time, $199. Note its product id.
- Copy the checkout links into `site/index.html` (the two `data-checkout`
  buttons currently point at `https://polar.sh/ai-layer/pro` and `/team`).

### 2. Deploy the site + webhook to Vercel
```bash
# from the repo root - the site is static, the webhook is a serverless function
vercel deploy --prod
```
`vercel.json` already serves `site/` and exposes `/api/polar-webhook`.

### 3. Configure the webhook in Polar
- Polar dashboard -> Settings -> Webhooks -> Add endpoint
- URL: `https://ai-layer.dev/api/polar-webhook`
- Events: at least `order.paid`
- Copy the signing secret (starts with `whsec_`).

### 4. Set Vercel environment variables
| Variable | Value |
|---|---|
| `POLAR_WEBHOOK_SECRET` | the `whsec_...` secret from step 3 |
| `AI_LAYER_SIGNING_KEY` | full contents of `~/.ai-layer-signing/private.pem` (multiline) |
| `POLAR_PRODUCT_MAP` | optional JSON, e.g. `{"prod_pro_id":"pro","prod_team_id":"team"}` |
| `RESEND_API_KEY` | optional - if set, the key is emailed to the buyer |
| `LICENSE_FROM_EMAIL` | optional - e.g. `ai-layer <license@ai-layer.dev>` |

Without `POLAR_PRODUCT_MAP` the webhook infers the tier from the product name
(must contain "pro" or "team").

### 5. Test it
- Use Polar's "Send test" on the webhook, or make a $0 test purchase.
- Check the Vercel function logs: a handled event returns `{ ok: true, tier }`.
- The local regression test covers signing + verification:
  `npm test -- polar-webhook`

## Issuing keys by hand (refunds, comps, enterprise)

```bash
node scripts/sign-license.mjs --email=buyer@x.com --tier=pro --sites=1
node scripts/sign-license.mjs --email=team@x.com --tier=team --sites=unlimited --days=365
```

## Notes
- The private signing key lives only in `~/.ai-layer-signing/private.pem` and in
  the `AI_LAYER_SIGNING_KEY` Vercel env var. It is never committed (`*.pem` is
  gitignored). Rotating it invalidates previously issued keys, so rotate only on
  compromise.
- Polar also has a native "License Keys" benefit, but those are Polar-format keys
  that require an online check. ai-layer uses its own offline format so Pro works
  in air-gapped CI - hence this custom webhook.
