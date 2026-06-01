/**
 * Vercel serverless function: Polar purchase -> ai-layer license key by email.
 * Zero standing infrastructure (Vercel free + Polar Merchant of Record + an
 * optional Resend free tier for delivery).
 *
 * Required env vars (Vercel project settings):
 *   POLAR_WEBHOOK_SECRET   the `whsec_...` secret from the Polar webhook config
 *   AI_LAYER_SIGNING_KEY   contents of ~/.ai-layer-signing/private.pem (multiline)
 *   POLAR_PRODUCT_MAP      optional JSON: {"<polar_product_id>":"pro","<id2>":"team"}
 *   RESEND_API_KEY         optional: if set, the key is emailed to the buyer
 *   LICENSE_FROM_EMAIL     optional: from-address for the email (default below)
 */
import { verifyPolarSignature, handlePolarEvent } from '../scripts/polar-webhook.mjs'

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
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to,
      subject: `Your ai-layer ${tier} license key`,
      text:
        `Thanks for buying ai-layer ${tier}.\n\n` +
        `Your license key:\n\n${key}\n\n` +
        `Activate it:\n  ai-layer license activate ${key}\n\n` +
        `Or set it in CI:\n  export AI_LAYER_LICENSE=${key}\n\n` +
        `Docs: https://github.com/nicolasworoszylo-jpg/ai-layer#readme\n`,
    }),
  })
  return { sent: res.ok, status: res.status }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'method not allowed' })
    return
  }
  const rawBody = await readRawBody(req)
  const ok = verifyPolarSignature({
    id: req.headers['webhook-id'],
    timestamp: req.headers['webhook-timestamp'],
    signature: req.headers['webhook-signature'],
    rawBody,
    secret: process.env.POLAR_WEBHOOK_SECRET,
  })
  if (!ok) {
    res.status(403).json({ error: 'invalid signature' })
    return
  }

  let event
  try {
    event = JSON.parse(rawBody)
  } catch {
    res.status(400).json({ error: 'invalid json' })
    return
  }

  const result = handlePolarEvent(event, {
    privatePem: process.env.AI_LAYER_SIGNING_KEY,
    productMap: JSON.parse(process.env.POLAR_PRODUCT_MAP || '{}'),
  })

  // Always 200 for events we intentionally ignore, so Polar does not retry them.
  if (!result.handled) {
    res.status(200).json({ ok: true, ignored: result.reason })
    return
  }

  const delivery = await emailKey(result.email, result.key, result.tier)
  res.status(200).json({ ok: true, tier: result.tier, emailed: delivery.sent })
}
