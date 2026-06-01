// Shared license-signing core. Used by scripts/sign-license.mjs (manual) and
// scripts/polar-webhook.mjs (automated on purchase). Keeps one source of truth
// for the AIL1 key format so the two paths can never drift.
import { createPrivateKey, sign } from 'node:crypto'

export const b64url = (b) =>
  Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/**
 * Sign an ai-layer license key.
 * @param {{email:string, tier:'pro'|'team', sites?:number|'unlimited', days?:number, privatePem:string, now?:number}} opts
 * @returns {{key:string, payload:object}}
 */
export function signLicense({ email, tier, sites = 1, days, privatePem, now }) {
  if (!email) throw new Error('email required')
  if (!['pro', 'team'].includes(tier)) throw new Error(`invalid tier: ${tier}`)
  const iat = now ?? Math.floor(Date.now() / 1000)
  const payload = { email, tier, sites: sites === 'unlimited' ? 'unlimited' : Number(sites), iat }
  if (days) payload.exp = iat + Number(days) * 86400
  const p = b64url(JSON.stringify(payload))
  const s = b64url(sign(null, Buffer.from(p, 'utf8'), createPrivateKey(privatePem)))
  return { key: `AIL1.${p}.${s}`, payload }
}
