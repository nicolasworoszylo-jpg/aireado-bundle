import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createHmac } from 'node:crypto'
import { verifyStripeSignature, resolveTierStripe, handleStripeEvent } from '../scripts/stripe-webhook.mjs'
import { verifyLicense } from '../src/license/index.js'

const PRIV_PATH = join(homedir(), '.ai-layer-signing', 'private.pem')
const hasPrivKey = existsSync(PRIV_PATH)

const secret = 'whsec_stripe_test'
const event = { type: 'checkout.session.completed', data: { object: { customer_details: { email: 'buyer@x.com' }, metadata: { tier: 'pro' }, amount_total: 4900 } } }
const rawBody = JSON.stringify(event)
const now = 1716900000000
const sigHeader = (body: string, s = secret, t = Math.floor(now / 1000)) =>
  `t=${t},v1=${createHmac('sha256', s).update(`${t}.${body}`).digest('hex')}`

describe('verifyStripeSignature', () => {
  it('accepts a correct signature within tolerance', () => {
    expect(verifyStripeSignature({ header: sigHeader(rawBody), rawBody, secret, now })).toBe(true)
  })
  it('rejects a wrong secret', () => {
    expect(verifyStripeSignature({ header: sigHeader(rawBody, 'whsec_wrong'), rawBody, secret, now })).toBe(false)
  })
  it('rejects a tampered body', () => {
    expect(verifyStripeSignature({ header: sigHeader(rawBody), rawBody: rawBody + ' ', secret, now })).toBe(false)
  })
  it('rejects a stale timestamp (replay)', () => {
    const old = Math.floor(now / 1000) - 9999
    expect(verifyStripeSignature({ header: sigHeader(rawBody, secret, old), rawBody, secret, now })).toBe(false)
  })
})

describe('resolveTierStripe', () => {
  it('prefers metadata.tier', () => {
    expect(resolveTierStripe({ metadata: { tier: 'team' } })).toBe('team')
  })
  it('falls back to amountMap', () => {
    expect(resolveTierStripe({ amount_total: 19900 }, { amountMap: { '19900': 'team' } })).toBe('team')
  })
  it('returns null when unmappable', () => {
    expect(resolveTierStripe({ amount_total: 1 })).toBeNull()
  })
})

describe('handleStripeEvent', () => {
  it('ignores non-checkout events', () => {
    expect(handleStripeEvent({ type: 'payment_intent.created', data: {} }, { privatePem: 'x' }).handled).toBe(false)
  })
  it('refuses a session with no email', () => {
    expect(handleStripeEvent({ type: 'checkout.session.completed', data: { object: { metadata: { tier: 'pro' } } } }, { privatePem: 'x' }).handled).toBe(false)
  })
})

describe.skipIf(!hasPrivKey)('handleStripeEvent - signed issuance (local maintainer only)', () => {
  const priv = hasPrivKey ? readFileSync(PRIV_PATH, 'utf8') : ''
  it('issues a pro key a real CLI install would accept', () => {
    const r = handleStripeEvent(event, { privatePem: priv })
    expect(r.handled).toBe(true)
    expect(r.tier).toBe('pro')
    const v = verifyLicense(r.key)
    expect(v.valid).toBe(true)
    expect(v.tier).toBe('pro')
    expect(v.payload?.email).toBe('buyer@x.com')
  })
})
