import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateInquiry, formatInquiryEmail } from './inquiry.mjs'

const base = { name: 'Ada', email: 'ada@x.com', message: 'Can it audit my Next.js site?', consent: 'on' }

test('accepts a valid inquiry', () => {
  const r = validateInquiry(base)
  assert.equal(r.ok, true)
  assert.equal(r.spam, false)
  assert.equal(r.errors.length, 0)
  assert.equal(r.clean.interest, 'not-sure') // default
})

test('rejects a bad email', () => {
  const r = validateInquiry({ ...base, email: 'nope' })
  assert.equal(r.ok, false)
  assert.ok(r.errors.includes('email'))
})

test('requires consent', () => {
  const r = validateInquiry({ ...base, consent: '' })
  assert.equal(r.ok, false)
  assert.ok(r.errors.includes('consent'))
})

test('honeypot marks spam and blocks', () => {
  const r = validateInquiry({ ...base, company: 'bot inc' })
  assert.equal(r.spam, true)
  assert.equal(r.ok, false)
})

test('validates enums and url', () => {
  assert.ok(validateInquiry({ ...base, interest: 'bogus' }).errors.includes('interest'))
  assert.ok(validateInquiry({ ...base, size: 'bogus' }).errors.includes('size'))
  assert.ok(validateInquiry({ ...base, website: 'not-a-url' }).errors.includes('website'))
  assert.equal(validateInquiry({ ...base, website: 'https://x.com', interest: 'team', size: '11-50' }).ok, true)
})

test('requires a real message', () => {
  assert.ok(validateInquiry({ ...base, message: 'hi' }).errors.includes('message'))
})

test('formatInquiryEmail includes the key fields', () => {
  const { clean } = validateInquiry({ ...base, website: 'https://x.com', interest: 'team', size: 'solo' })
  const out = formatInquiryEmail(clean)
  assert.match(out, /Ada/)
  assert.match(out, /ada@x\.com/)
  assert.match(out, /team/)
  assert.match(out, /Next\.js/)
})
