/**
 * Polar -> ai-layer license issuance.
 *
 * On a paid order, Polar sends an `order.paid` webhook (Standard Webhooks spec).
 * This module verifies the signature, maps the purchased product to a tier, and
 * signs an offline AIL1 license key. Delivery (email) is up to the caller.
 *
 * Framework-agnostic: see ../api/polar-webhook.js for the Vercel wrapper.
 *
 * Polar signature scheme (Standard Webhooks, Polar variant):
 *   headers: webhook-id, webhook-timestamp, webhook-signature
 *   signed content: `${id}.${timestamp}.${rawBody}`
 *   HMAC-SHA256, base64; the `whsec_...` secret is used RAW as the HMAC key
 *   (Polar does not base64-decode it). The signature header is a space-separated
 *   list of `v1,<base64sig>` entries.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import { signLicense } from './lib/sign.mjs'

export function verifyPolarSignature({ id, timestamp, signature, rawBody, secret }) {
  if (!id || !timestamp || !signature || !secret) return false
  const expected = createHmac('sha256', secret)
    .update(`${id}.${timestamp}.${rawBody}`)
    .digest('base64')
  const expectedBuf = Buffer.from(expected, 'base64')
  const candidates = signature.split(' ').map(s => (s.includes(',') ? s.split(',')[1] : s))
  return candidates.some(sig => {
    try {
      const got = Buffer.from(sig, 'base64')
      return got.length === expectedBuf.length && timingSafeEqual(got, expectedBuf)
    } catch {
      return false
    }
  })
}

/** Map a Polar product to an ai-layer tier. */
export function resolveTier(order, productMap = {}) {
  const productId = order?.product?.id ?? order?.product_id
  if (productId && productMap[productId]) return productMap[productId]
  const name = (order?.product?.name ?? '').toLowerCase()
  if (name.includes('team')) return 'team'
  if (name.includes('pro')) return 'pro'
  return null
}

/**
 * Process a verified Polar event into a license key.
 * @param {object} event parsed webhook body
 * @param {{privatePem:string, productMap?:object}} cfg
 */
export function handlePolarEvent(event, { privatePem, productMap = {} }) {
  if (event?.type !== 'order.paid') {
    return { handled: false, reason: `ignored event: ${event?.type}` }
  }
  const order = event.data ?? {}
  const email = order.customer?.email ?? order.customer_email ?? null
  const tier = resolveTier(order, productMap)
  if (!email) return { handled: false, reason: 'no customer email in order' }
  if (!tier) return { handled: false, reason: 'could not map product to a tier' }

  const { key, payload } = signLicense({
    email,
    tier,
    sites: tier === 'team' ? 'unlimited' : 1,
    privatePem,
  })
  return { handled: true, email, tier, key, payload }
}
