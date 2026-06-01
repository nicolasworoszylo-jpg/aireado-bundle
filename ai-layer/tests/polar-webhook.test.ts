import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createHmac } from 'node:crypto'
import { verifyPolarSignature, resolveTier, handlePolarEvent } from '../scripts/polar-webhook.mjs'
import { verifyLicense } from '../src/license/index.js'

const PRIV_PATH = join(homedir(), '.ai-layer-signing', 'private.pem')
const hasPrivKey = existsSync(PRIV_PATH)

const secret = 'whsec_test_secret_123'
const event = { type: 'order.paid', data: { customer: { email: 'buyer@example.com' }, product: { name: 'ai-layer Pro' } } }
const rawBody = JSON.stringify(event)
const id = 'msg_abc'
const ts = '1716900000'
const sign = (body: string, s = secret) =>
  'v1,' + createHmac('sha256', s).update(`${id}.${ts}.${body}`).digest('base64')

describe('verifyPolarSignature (Standard Webhooks, Polar variant)', () => {
  it('accepts a correct signature', () => {
    expect(verifyPolarSignature({ id, timestamp: ts, signature: sign(rawBody), rawBody, secret })).toBe(true)
  })
  it('rejects a wrong secret', () => {
    expect(verifyPolarSignature({ id, timestamp: ts, signature: sign(rawBody), rawBody, secret: 'whsec_wrong' })).toBe(false)
  })
  it('rejects a tampered body', () => {
    expect(verifyPolarSignature({ id, timestamp: ts, signature: sign(rawBody), rawBody: rawBody + ' ', secret })).toBe(false)
  })
  it('rejects missing parts', () => {
    expect(verifyPolarSignature({ id: '', timestamp: ts, signature: sign(rawBody), rawBody, secret })).toBe(false)
  })
})

describe('resolveTier', () => {
  it('maps by product id first', () => {
    expect(resolveTier({ product: { id: 'prod_1' } }, { prod_1: 'team' })).toBe('team')
  })
  it('falls back to product name', () => {
    expect(resolveTier({ product: { name: 'ai-layer Pro' } })).toBe('pro')
    expect(resolveTier({ product: { name: 'ai-layer Team' } })).toBe('team')
  })
  it('returns null when unknown', () => {
    expect(resolveTier({ product: { name: 'something else' } })).toBeNull()
  })
})

describe('handlePolarEvent', () => {
  it('ignores non order.paid events', () => {
    expect(handlePolarEvent({ type: 'order.refunded', data: {} }, { privatePem: 'x' }).handled).toBe(false)
  })
  it('refuses orders with no email', () => {
    const r = handlePolarEvent({ type: 'order.paid', data: { product: { name: 'Pro' } } }, { privatePem: 'x' })
    expect(r.handled).toBe(false)
  })
})

describe.skipIf(!hasPrivKey)('handlePolarEvent - signed issuance (local maintainer only)', () => {
  const priv = hasPrivKey ? readFileSync(PRIV_PATH, 'utf8') : ''

  it('issues a pro key a real CLI install would accept', () => {
    const r = handlePolarEvent(event, { privatePem: priv })
    expect(r.handled).toBe(true)
    expect(r.tier).toBe('pro')
    const v = verifyLicense(r.key)
    expect(v.valid).toBe(true)
    expect(v.tier).toBe('pro')
    expect(v.payload?.email).toBe('buyer@example.com')
  })

  it('issues a team key with unlimited sites', () => {
    const teamEvent = { type: 'order.paid', data: { customer: { email: 't@x.com' }, product: { name: 'ai-layer Team' } } }
    const r = handlePolarEvent(teamEvent, { privatePem: priv })
    expect(r.tier).toBe('team')
    expect(r.payload?.sites).toBe('unlimited')
  })
})
