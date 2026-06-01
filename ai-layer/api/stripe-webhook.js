/**
 * Vercel serverless function: Stripe purchase -> ai-layer license key by email.
 * Drop-in alternative to api/polar-webhook.js. Use whichever provider you wire up.
 *
 * Env vars:
 *   STRIPE_WEBHOOK_SECRET  the `whsec_...` signing secret from the Stripe webhook endpoint
 *   AI_LAYER_SIGNING_KEY   contents of ~/.ai-layer-signing/private.pem (multiline)
 *   STRIPE_AMOUNT_MAP      optional JSON: {"4900":"pro","19900":"team"} (amount_total in cents)
 *   RESEND_API_KEY         optional: if set, the key is emailed to the buyer
 *   LICENSE_FROM_EMAIL     optional from-address
 *
 * Set `metadata.tier` = "pro"|"team" on the Stripe Price/Payment Link for the
 * most reliable mapping; STRIPE_AMOUNT_MAP is the fallback.
 */
import { verifyStripeSignature, handleStripeEvent } from '../scripts/stripe-webhook.mjs'

export const config = { api: { bodyParser: false } }

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (c) => (data += c))
    req.on('end', () => resolve(data))
    req.on('error', reject)
  })
}

async function emailKey(to, key, tier) {
  if (!process.env.RESEND_API_KEY) return { sent: false }
  const from = process.env.LICENSE_FROM_EMAIL || 'ai-layer <license@ai-layer.dev>'
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from, to,
      subject: `Your ai-layer ${tier} license key`,
      text: `Thanks for buying ai-layer ${tier}.\n\nYour license key:\n\n${key}\n\nActivate it:\n  ai-layer license activate ${key}\n`,
    }),
  })
  return { sent: res.ok }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ ok: false, error: 'method not allowed' }); return }
  const rawBody = await readRawBody(req)
  const ok = verifyStripeSignature({
    header: req.headers['stripe-signature'],
    rawBody,
    secret: process.env.STRIPE_WEBHOOK_SECRET,
  })
  if (!ok) { res.status(403).json({ ok: false, error: 'invalid signature' }); return }

  let event
  try { event = JSON.parse(rawBody) } catch { res.status(400).json({ ok: false, error: 'invalid json' }); return }

  const result = handleStripeEvent(event, {
    privatePem: process.env.AI_LAYER_SIGNING_KEY,
    amountMap: JSON.parse(process.env.STRIPE_AMOUNT_MAP || '{}'),
  })
  if (!result.handled) { res.status(200).json({ ok: true, ignored: result.reason }); return }

  const delivery = await emailKey(result.email, result.key, result.tier)
  res.status(200).json({ ok: true, tier: result.tier, emailed: delivery.sent })
}
