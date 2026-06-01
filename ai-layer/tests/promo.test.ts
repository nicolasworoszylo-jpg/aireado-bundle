import { describe, it, expect } from 'vitest'
import { validatePromo } from '../scripts/lib/promo.mjs'

const reg = {
  'LAUNCH-PRO-FREE': { kind: 'comp', tier: 'pro', maxUses: 50, uses: 3 },
  'PARTNER-TEAM': { kind: 'comp', tier: 'team', maxUses: 1, uses: 1 },
  'EARLYBIRD30': { kind: 'percent', value: 30 },
  'EXPIRED': { kind: 'percent', value: 50, exp: 1000 },
  'BADPCT': { kind: 'percent', value: 200 },
}

describe('validatePromo', () => {
  it('accepts a comp code and is case-insensitive', () => {
    const r = validatePromo('launch-pro-free', reg)
    expect(r.valid).toBe(true)
    expect(r.kind).toBe('comp')
    expect(r.tier).toBe('pro')
  })
  it('accepts a percent code', () => {
    const r = validatePromo('EARLYBIRD30', reg)
    expect(r.valid).toBe(true)
    expect(r.kind).toBe('percent')
    expect(r.value).toBe(30)
  })
  it('rejects unknown / empty', () => {
    expect(validatePromo('NOPE', reg).valid).toBe(false)
    expect(validatePromo('', reg).reason).toBe('empty code')
  })
  it('rejects expired', () => {
    expect(validatePromo('EXPIRED', reg, Date.now()).reason).toBe('expired')
  })
  it('rejects when usage limit reached', () => {
    expect(validatePromo('PARTNER-TEAM', reg).reason).toBe('usage limit reached')
  })
  it('rejects an out-of-range percent', () => {
    expect(validatePromo('BADPCT', reg).reason).toBe('invalid percent')
  })
})
