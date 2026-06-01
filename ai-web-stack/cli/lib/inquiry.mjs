/**
 * Inquiry questionnaire - pure validation + email formatting (no IO, testable).
 * Used by ../../api/inquiry.js (the Vercel handler) and unit-tested.
 */
export const INTERESTS = ['llm-lens', 'ai-layer-pro', 'team', 'not-sure']
export const SIZES = ['solo', '2-10', '11-50', '50+']

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/**
 * @param {Record<string,unknown>} d raw form data
 * @returns {{ok:boolean, spam:boolean, errors:string[], clean:object}}
 */
export function validateInquiry(d = {}) {
  const errors = []
  const s = (v) => (v == null ? '' : String(v)).trim()

  // honeypot: real users never fill the hidden "company" field
  const spam = s(d.company) !== ''

  const name = s(d.name)
  if (name.length < 2 || name.length > 120) errors.push('name')

  const email = s(d.email)
  if (!EMAIL_RE.test(email)) errors.push('email')

  const website = s(d.website)
  if (website && !/^https?:\/\/.+\..+/i.test(website)) errors.push('website')

  const interest = s(d.interest)
  if (interest && !INTERESTS.includes(interest)) errors.push('interest')

  const size = s(d.size)
  if (size && !SIZES.includes(size)) errors.push('size')

  const message = s(d.message)
  if (message.length < 5 || message.length > 4000) errors.push('message')

  const consent = d.consent === true || d.consent === 'on' || d.consent === 'true' || d.consent === '1'
  if (!consent) errors.push('consent')

  const clean = { name, email, website, interest: interest || 'not-sure', size, message }
  return { ok: errors.length === 0 && !spam, spam, errors, clean }
}

export function formatInquiryEmail(c) {
  return [
    'New Aireado inquiry',
    '',
    `Name:      ${c.name}`,
    `Email:     ${c.email}`,
    `Website:   ${c.website || '-'}`,
    `Interest:  ${c.interest}`,
    `Team size: ${c.size || '-'}`,
    '',
    'Message:',
    c.message,
  ].join('\n')
}
