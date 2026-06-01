/**
 * Discount / promo codes - pure validation (no IO, testable).
 *
 * Two kinds of discount exist for Aireado / ai-layer:
 *  - PROVIDER coupons (Polar / Stripe native): percentage or fixed off at
 *    checkout. The payment provider applies them; our webhook still issues the
 *    license on the (discounted, possibly $0) paid order. Nothing to do in code.
 *  - SELF-ISSUED promo codes (this module): codes we control for launches,
 *    influencers, partners. A "comp" code grants a free license of a tier; a
 *    "percent" code is a hint we mirror as a provider coupon. Tracked in a
 *    promos.json registry (see promos.sample.json).
 */

/**
 * @param {string} code
 * @param {Record<string, {kind:'comp'|'percent', tier?:'pro'|'team', value?:number, exp?:number, maxUses?:number, uses?:number}>} registry
 * @param {number} [now] unix ms
 */
export function validatePromo(code, registry = {}, now = Date.now()) {
  const c = (code || '').trim().toUpperCase()
  if (!c) return { valid: false, reason: 'empty code' }
  const p = registry[c]
  if (!p) return { valid: false, reason: 'unknown code' }
  if (p.exp && p.exp * 1000 < now) return { valid: false, reason: 'expired' }
  if (typeof p.maxUses === 'number' && (p.uses || 0) >= p.maxUses) return { valid: false, reason: 'usage limit reached' }
  if (p.kind === 'comp') {
    const tier = p.tier || 'pro'
    if (!['pro', 'team'].includes(tier)) return { valid: false, reason: 'invalid tier' }
    return { valid: true, code: c, kind: 'comp', tier }
  }
  if (p.kind === 'percent') {
    if (!(p.value > 0 && p.value <= 100)) return { valid: false, reason: 'invalid percent' }
    return { valid: true, code: c, kind: 'percent', value: p.value, tier: p.tier || null }
  }
  return { valid: false, reason: 'invalid kind' }
}
