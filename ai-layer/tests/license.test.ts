import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createPrivateKey, sign } from 'node:crypto'
import { verifyLicense, hasFeature, gate, FEATURES } from '../src/license/index.js'

const PRIV_PATH = join(homedir(), '.ai-layer-signing', 'private.pem')
const hasPrivKey = existsSync(PRIV_PATH)

const b64url = (buf: Buffer | string) =>
  Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

function makeKey(payload: Record<string, unknown>): string {
  const priv = createPrivateKey(readFileSync(PRIV_PATH, 'utf8'))
  const p = b64url(JSON.stringify(payload))
  const s = b64url(sign(null, Buffer.from(p, 'utf8'), priv))
  return `AIL1.${p}.${s}`
}

describe('verifyLicense - rejection paths', () => {
  it('rejects missing keys', () => {
    expect(verifyLicense(null).valid).toBe(false)
    expect(verifyLicense(null).tier).toBe('free')
    expect(verifyLicense(undefined).reason).toBe('no key')
  })

  it('rejects malformed keys', () => {
    expect(verifyLicense('garbage').reason).toBe('malformed key')
    expect(verifyLicense('WRONG.a.b').reason).toBe('malformed key')
  })

  it('rejects a tampered signature', () => {
    const r = verifyLicense('AIL1.eyJ0aWVyIjoidGVhbSJ9.bm90YXJlYWxzaWc')
    expect(r.valid).toBe(false)
    expect(r.tier).toBe('free')
  })
})

describe('feature gating', () => {
  it('maps core commands to free and advanced ones to pro/team', () => {
    expect(FEATURES['audit']).toBe('free')
    expect(FEATURES['generate:full']).toBe('pro')
    expect(FEATURES['whitelabel']).toBe('team')
  })

  it('respects tier ranking', () => {
    expect(hasFeature('audit', 'free')).toBe(true)
    expect(hasFeature('generate:full', 'free')).toBe(false)
    expect(hasFeature('generate:full', 'pro')).toBe(true)
    expect(hasFeature('whitelabel', 'pro')).toBe(false)
    expect(hasFeature('whitelabel', 'team')).toBe(true)
  })

  it('gate() reports required vs current tier', () => {
    const g = gate('generate:full', null)
    expect(g.required).toBe('pro')
    expect(g.current).toBe('free') // no key in test env
    expect(g.allowed).toBe(false)
  })
})

describe.skipIf(!hasPrivKey)('verifyLicense - signed keys (local maintainer only)', () => {
  it('accepts a valid pro key', () => {
    const iat = Math.floor(Date.now() / 1000)
    const r = verifyLicense(makeKey({ email: 'buyer@x.com', tier: 'pro', sites: 1, iat }))
    expect(r.valid).toBe(true)
    expect(r.tier).toBe('pro')
    expect(r.payload?.email).toBe('buyer@x.com')
  })

  it('rejects an expired key', () => {
    const iat = Math.floor(Date.now() / 1000) - 100000
    const r = verifyLicense(makeKey({ email: 'old@x.com', tier: 'pro', sites: 1, iat, exp: iat + 10 }))
    expect(r.valid).toBe(false)
    expect(r.reason).toBe('expired')
  })
})
