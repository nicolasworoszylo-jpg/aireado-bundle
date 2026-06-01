#!/usr/bin/env node
/**
 * Issue an ai-layer Pro/Team license key. Maintainer-only.
 *
 * Reads the private key from ~/.ai-layer-signing/private.pem (never in the repo).
 * Run this from a Polar/Lemon Squeezy purchase webhook or by hand after a sale.
 *
 * Usage:
 *   node scripts/sign-license.mjs --email=buyer@x.com --tier=pro --sites=1
 *   node scripts/sign-license.mjs --email=team@x.com --tier=team --sites=unlimited --days=365
 */
import { createPrivateKey, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const args = process.argv.slice(2)
const flag = (n, d = null) => {
  const a = args.find(x => x.startsWith(`--${n}=`))
  return a ? a.split('=').slice(1).join('=') : d
}

const email = flag('email')
const tier = flag('tier', 'pro')
const sitesRaw = flag('sites', '1')
const days = flag('days')

if (!email) {
  console.error('Usage: node scripts/sign-license.mjs --email=<buyer> --tier=pro|team [--sites=N|unlimited] [--days=N]')
  process.exit(1)
}
if (!['pro', 'team'].includes(tier)) {
  console.error(`Invalid tier "${tier}" - use pro or team`)
  process.exit(1)
}

const b64url = buf => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const iat = Math.floor(Date.now() / 1000)
const payload = {
  email,
  tier,
  sites: sitesRaw === 'unlimited' ? 'unlimited' : Number(sitesRaw),
  iat,
}
if (days) payload.exp = iat + Number(days) * 86400

const privPem = readFileSync(join(homedir(), '.ai-layer-signing', 'private.pem'), 'utf8')
const priv = createPrivateKey(privPem)

const payloadB64 = b64url(JSON.stringify(payload))
const sigB64 = b64url(sign(null, Buffer.from(payloadB64, 'utf8'), priv))
const key = `AIL1.${payloadB64}.${sigB64}`

console.log('\nLicense key for', email, `(${tier}):\n`)
console.log(key)
console.log('\nActivate with:  ai-layer license activate', key)
console.log('Or set:         export AI_LAYER_LICENSE=' + key + '\n')
