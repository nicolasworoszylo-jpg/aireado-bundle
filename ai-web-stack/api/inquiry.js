/**
 * Vercel serverless function: Aireado inquiry questionnaire -> email.
 * Zero standing cost (Vercel free + Resend free tier).
 *
 * Env vars:
 *   RESEND_API_KEY     required to actually send (without it, requests validate
 *                      but the message is only logged - so you never silently
 *                      "succeed" with nothing delivered)
 *   INQUIRY_TO         where inquiries are sent (e.g. hello@aireado.com)
 *   INQUIRY_FROM       optional from-address (default below)
 *
 * Accepts JSON (fetch) or urlencoded (native form post). Honeypot anti-spam.
 */
import { validateInquiry, formatInquiryEmail } from '../cli/lib/inquiry.mjs'

export const config = { api: { bodyParser: false } }

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (c) => (data += c))
    req.on('end', () => resolve(data))
    req.on('error', reject)
  })
}

function parseBody(raw, contentType = '') {
  if (contentType.includes('application/json')) {
    try { return JSON.parse(raw) } catch { return {} }
  }
  const out = {}
  for (const [k, v] of new URLSearchParams(raw)) out[k] = v
  return out
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ ok: false, error: 'method not allowed' }); return }

  const raw = await readRawBody(req)
  const data = parseBody(raw, req.headers['content-type'] || '')
  const { ok, spam, errors, clean } = validateInquiry(data)

  // Silently accept spam so bots get no signal; do nothing with it.
  if (spam) { res.status(200).json({ ok: true }); return }
  if (!ok) { res.status(400).json({ ok: false, errors }); return }

  if (process.env.RESEND_API_KEY) {
    try {
      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: process.env.INQUIRY_FROM || 'Aireado <inquiries@aireado.com>',
          to: process.env.INQUIRY_TO || 'hello@aireado.com',
          reply_to: clean.email,
          subject: `Inquiry from ${clean.name} (${clean.interest})`,
          text: formatInquiryEmail(clean),
        }),
      })
    } catch (e) {
      res.status(502).json({ ok: false, error: 'delivery failed' }); return
    }
  } else {
    // No mailer configured yet - log so the submission is never lost silently.
    console.log('[inquiry] (no RESEND_API_KEY set)\n' + formatInquiryEmail(clean))
  }

  res.status(200).json({ ok: true })
}
