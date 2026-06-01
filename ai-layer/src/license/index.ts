/**
 * Offline license verification for ai-layer Pro / Team.
 *
 * Design goals:
 *  - Zero infrastructure: keys are verified locally with an embedded Ed25519
 *    public key. No license server, no network call, no telemetry.
 *  - Tamper-proof: a key is a signed payload. Editing the tier or expiry
 *    invalidates the signature.
 *  - Graceful: a missing or invalid key silently falls back to the free tier.
 *    ai-layer's core is and stays MIT - Pro only gates advanced commands.
 *
 * Key resolution order (first hit wins):
 *  1. explicit argument
 *  2. process.env.AI_LAYER_LICENSE
 *  3. "license" field in ai-layer.config.json (cwd)
 *  4. ~/.ai-layer/license file
 */
import { verify, createPublicKey } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { SIGNING_PUBLIC_KEY, LICENSE_PREFIX } from './keys.js'

export type Tier = 'free' | 'pro' | 'team'

const TIER_RANK: Record<Tier, number> = { free: 0, pro: 1, team: 2 }

export interface LicensePayload {
  /** Buyer email - what the key was issued to. */
  email: string
  /** Entitlement level. */
  tier: Tier
  /** Number of sites/projects the key covers, or 'unlimited'. */
  sites?: number | 'unlimited'
  /** Issued-at, unix seconds. */
  iat: number
  /** Expiry, unix seconds. Omitted = perpetual license. */
  exp?: number
}

export interface VerifyResult {
  valid: boolean
  tier: Tier
  payload?: LicensePayload
  reason?: string
}

/**
 * Feature -> minimum tier required. Everything not listed is free.
 * Pro features are the ones that run on the user's own machine/CI, so they
 * cost the maintainer nothing to ship.
 */
export const FEATURES = {
  // free core
  'audit': 'free',
  'generate': 'free',
  'transform': 'free',
  'install': 'free',
  'serve': 'free',
  'init': 'free',
  'ci': 'free',
  // pro
  'generate:full': 'pro',       // llms-full.txt deep content generation
  'audit:json': 'pro',          // machine-readable audit output
  'audit:baseline': 'pro',      // score regression tracking in CI
  'presets': 'pro',             // framework preset packs (next/astro/hydrogen)
  'jsonld:full': 'pro',         // full Schema.org suite vs basic set
  // team / agency (the reseller tier: unlimited client sites, ships nothing the maintainer hosts)
  'whitelabel': 'team',         // white-label, client-ready reports (your logo, your accent)
  'report:compare': 'team',     // competitor batch comparison in the report
  'report:html': 'team',        // branded HTML/PDF client deliverable
  'resell': 'team',             // right to deliver audits to clients as a paid service
  'seats': 'team',              // multi-seat activation
} as const satisfies Record<string, Tier>

export type Feature = keyof typeof FEATURES

function base64urlToBuffer(s: string): Buffer {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4))
  return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64')
}

/** Verify a license key string offline. Never throws. */
export function verifyLicense(key: string | null | undefined): VerifyResult {
  if (!key || typeof key !== 'string') {
    return { valid: false, tier: 'free', reason: 'no key' }
  }
  const parts = key.trim().split('.')
  if (parts.length !== 3 || parts[0] !== LICENSE_PREFIX) {
    return { valid: false, tier: 'free', reason: 'malformed key' }
  }
  const [, payloadB64, sigB64] = parts
  try {
    const pub = createPublicKey(SIGNING_PUBLIC_KEY)
    const ok = verify(null, Buffer.from(payloadB64, 'utf8'), pub, base64urlToBuffer(sigB64))
    if (!ok) return { valid: false, tier: 'free', reason: 'bad signature' }

    const payload = JSON.parse(base64urlToBuffer(payloadB64).toString('utf8')) as LicensePayload
    if (!payload.tier || !(payload.tier in TIER_RANK)) {
      return { valid: false, tier: 'free', reason: 'unknown tier' }
    }
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      return { valid: false, tier: 'free', payload, reason: 'expired' }
    }
    return { valid: true, tier: payload.tier, payload }
  } catch (e) {
    return { valid: false, tier: 'free', reason: 'verify error: ' + (e as Error).message }
  }
}

/** Resolve the active license key from the standard locations. */
export function resolveLicenseKey(explicit?: string | null): string | null {
  if (explicit) return explicit
  if (process.env.AI_LAYER_LICENSE) return process.env.AI_LAYER_LICENSE
  try {
    const cfgPath = resolve(process.cwd(), 'ai-layer.config.json')
    if (existsSync(cfgPath)) {
      const cfg = JSON.parse(readFileSync(cfgPath, 'utf8')) as { license?: string }
      if (cfg.license) return cfg.license
    }
  } catch { /* ignore */ }
  try {
    const filePath = join(homedir(), '.ai-layer', 'license')
    if (existsSync(filePath)) return readFileSync(filePath, 'utf8').trim()
  } catch { /* ignore */ }
  return null
}

/** Current entitlement tier (free if no valid key). */
export function getActiveTier(explicit?: string | null): Tier {
  return verifyLicense(resolveLicenseKey(explicit)).tier
}

/** Does `tier` unlock `feature`? */
export function hasFeature(feature: Feature, tier: Tier): boolean {
  return TIER_RANK[tier] >= TIER_RANK[FEATURES[feature]]
}

/** Throwable gate for CLI/programmatic use. Returns null when allowed. */
export function gate(feature: Feature, explicit?: string | null): { allowed: boolean; required: Tier; current: Tier } {
  const current = getActiveTier(explicit)
  const required = FEATURES[feature]
  return { allowed: hasFeature(feature, current), required, current }
}

export { TIER_RANK }
