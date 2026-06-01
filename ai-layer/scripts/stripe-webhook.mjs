/**
 * Stripe -> ai-layer license issuance. Drop-in alternative to Polar; pick one.
 *
 * On `checkout.session.completed`, verify the Stripe signature, map the purchase
 * to a tier and sign an offline AIL1 license key. Framework-agnostic; see
 * ../api/stripe-webhook.js for the Vercel wrapper.
 *
 * Stripe signature: header `stripe-signature: t=<ts>,v1=<hex>`; signed payload is
 * `${t}.${rawBody}`, HMAC-SHA256 (hex) with the endpoint signing secret (whsec_...).
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import { signLicense } from './lib/sign.mjs'

export function verifyStripeSignature({ header, rawBody, secret, toleranceSec = 300, now = Date.now() }) {
  if (!header || !rawBody || !secret) return false
  const parts = {}
  for (const kv of header.split(',')) { const i = kv.indexOf('='); if (i > 0) parts[kv.slice(0, i).trim()] = kv.slice(i + 1).trim() }
  const t = parts.t, v1 = parts.v1
  if (!t || !v1) return false
  if (Math.abs(now / 1000 - Number(t)) > toleranceSec) return false // replay protection
  const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex')
  try {
    const a = Buffer.from(expected), b = Buffer.from(v1)
    return a.length === b.length && timingSafeEqual(a, b)
  } catch { return false }
}

/** Map a Stripe checkout session to a tier. Prefer metadata.tier on the Price/Payment Link. */
export function resolveTierStripe(session, { productMap = {}, amountMap = {} } = {}) {
  const t = session?.metadata?.tier
  if (t && ['pro', 'team'].includes(t)) return t
  const pid = session?.metadata?.product
  if (pid && productMap[pid]) return productMap[pid]
  const amt = session?.amount_total
  if (amt != null && amountMap[String(amt)]) return amountMap[String(amt)]
  return null
}

export function handleStripeEvent(event, { privatePem, productMap = {}, amountMap = {} }) {
  if (event?.type !== 'checkout.session.completed') {
    return { handled: false, reason: `ignored event: ${event?.type}` }
  }
  const s = event.data?.object ?? {}
  const email = s.customer_details?.email ?? s.customer_email ?? null
  const tier = resolveTierStripe(s, { productMap, amountMap })
  if (!email) return { handled: false, reason: 'no customer email in session' }
  if (!tier) return { handled: false, reason: 'could not map session to a tier (set metadata.tier on the Price)' }

  const { key, payload } = signLicense({
    email,
    tier,
    sites: tier === 'team' ? 'unlimited' : 1,
    privatePem,
  })
  return { handled: true, email, tier, key, payload }
}
