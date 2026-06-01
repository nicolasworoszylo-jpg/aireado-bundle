import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bandFor, recommend, buildReport, formatReportMd,
  diffReports, buildChangelog, buildComparison, badgeSvg, formatReportHtml,
} from './report.mjs'

test('bandFor maps score to band', () => {
  assert.equal(bandFor(95), 'green')
  assert.equal(bandFor(70), 'yellow')
  assert.equal(bandFor(40), 'orange')
  assert.equal(bandFor(10), 'red')
})

test('recommend skips info, sorts by priority, maps codes', () => {
  const audit = {
    issues: [
      { code: 'CHECK_LLMS_TXT', severity: 'info', message: 'x' },
      { code: 'IMAGES_NO_ALT', severity: 'warning', message: 'x', count: 3 },
      { code: 'NO_MAIN', severity: 'error', message: 'x' },
      { code: 'NO_JSON_LD', severity: 'error', message: 'x' },
    ],
  }
  const recs = recommend(audit)
  assert.ok(!recs.some(r => r.code === 'CHECK_LLMS_TXT'), 'info dropped')
  assert.equal(recs[0].code, 'NO_MAIN', 'priority 1 first')
  assert.equal(recs[recs.length - 1].code, 'IMAGES_NO_ALT', 'priority 3 last')
  assert.ok(recs.find(r => r.code === 'IMAGES_NO_ALT').count === 3)
})

test('recommend surfaces SPA risk first and keeps GEO levers, still skips pure-info', () => {
  const audit = { issues: [
    { code: 'NO_STATISTICS', severity: 'info' },
    { code: 'SPA_RISK', severity: 'info' },
    { code: 'CHECK_LLMS_TXT', severity: 'info' },
  ] }
  const recs = recommend(audit)
  assert.equal(recs[0].code, 'SPA_RISK', 'SPA risk is priority 1')
  assert.ok(recs.some(r => r.code === 'NO_STATISTICS'), 'GEO lever kept')
  assert.ok(!recs.some(r => r.code === 'CHECK_LLMS_TXT'), 'pure-info still skipped')
})

test('recommend adds missing-file recommendations', () => {
  const recs = recommend({ issues: [] }, { llmsTxt: false, agentCard: false, robots: true })
  const codes = recs.map(r => r.code)
  assert.ok(codes.includes('NO_LLMS_TXT'))
  assert.ok(codes.includes('NO_AGENT_CARD'))
  assert.ok(!codes.includes('NO_ROBOTS'), 'present file not flagged')
})

test('buildReport uses structural score without lens', () => {
  const r = buildReport({ url: 'https://x.test', audit: { score: 72, issues: [], passed: [] } })
  assert.equal(r.overall, 72)
  assert.equal(r.band, 'yellow')
  assert.equal(r.comprehension.available, false)
  assert.match(r.basis, /structural/)
})

test('buildReport prefers lens comprehension when present', () => {
  const r = buildReport({
    url: 'https://x.test',
    audit: { score: 90, issues: [], passed: [] },
    lens: { overall: 40, visibility: 18, comprehension: 22 },
  })
  assert.equal(r.overall, 40, 'lens overall wins')
  assert.equal(r.band, 'orange')
  assert.equal(r.comprehension.available, true)
  assert.equal(r.comprehension.visibility, 18)
  assert.match(r.basis, /empirical/)
})

test('formatReportMd renders url, scores and fix command', () => {
  const r = buildReport({
    url: 'https://x.test',
    audit: { score: 55, issues: [{ code: 'NO_MAIN', severity: 'error', message: 'x' }], passed: [] },
    files: { llmsTxt: false },
  })
  const md = formatReportMd(r)
  assert.match(md, /AI Readiness Report/)
  assert.match(md, /https:\/\/x\.test/)
  assert.match(md, /55\/100/)
  assert.match(md, /Fix next/)
  assert.match(md, /npx ai-layer install/)
})

test('formatReportMd celebrates a clean page', () => {
  const r = buildReport({ url: 'https://x.test', audit: { score: 100, issues: [], passed: [] }, files: { llmsTxt: true, agentCard: true, robots: true } })
  assert.match(formatReportMd(r), /AI-ready/)
})

// ── new: proof, comparison, badge, white-label report ──────────────────────

const mkReport = (url, score, issues = []) =>
  buildReport({ url, audit: { score, issues, passed: [] }, files: { llmsTxt: false } })

test('diffReports computes delta and what was fixed', () => {
  const before = mkReport('https://x.test', 38, [{ code: 'NO_MAIN', severity: 'error' }, { code: 'NO_JSON_LD', severity: 'error' }])
  const after = mkReport('https://x.test', 86, [{ code: 'NO_JSON_LD', severity: 'error' }])
  const d = diffReports(before, after)
  assert.equal(d.delta, 48)
  assert.equal(d.improved, true)
  assert.equal(d.bandAfter, 'green')
  assert.ok(d.fixed.some(f => f.code === 'NO_MAIN'), 'NO_MAIN reported as fixed')
  assert.ok(!d.fixed.some(f => f.code === 'NO_JSON_LD'), 'still-open issue not counted as fixed')
})

test('buildChangelog lists plain-language fixes', () => {
  const before = mkReport('https://x.test', 40, [{ code: 'NO_MAIN', severity: 'error' }])
  const after = mkReport('https://x.test', 90, [])
  const log = buildChangelog(before, after)
  assert.equal(log.length, 1)
  assert.match(log[0], /<main>/)
})

test('buildComparison ranks you against competitors', () => {
  const cmp = buildComparison([
    { report: mkReport('https://you.com', 38), you: true },
    { report: mkReport('https://a.com', 71), label: 'a.com' },
    { report: mkReport('https://b.com', 80), label: 'b.com' },
  ])
  assert.equal(cmp.total, 3)
  assert.equal(cmp.rows[0].score, 80, 'sorted desc')
  assert.equal(cmp.yourRank, 3)
  assert.equal(cmp.gapToLeader, 42)
})

test('badgeSvg is valid svg clamped 0-100', () => {
  const svg = badgeSvg(38)
  assert.match(svg, /^<svg/)
  assert.match(svg, /38/)
  assert.match(badgeSvg(150), />100</, 'clamps over 100')
  assert.match(badgeSvg(-5), />0</, 'clamps under 0')
})

test('formatReportHtml is self-contained and escapes injection', () => {
  const r = mkReport('https://x.test/"><script>alert(1)</script>', 55, [{ code: 'NO_MAIN', severity: 'error' }])
  const html = formatReportHtml(r, { brand: 'Studio X', accent: '#0b5', locale: 'pl', date: '2026-06-01' })
  assert.match(html, /^<!doctype html>/)
  assert.ok(html.includes('Studio X'), 'brand rendered')
  assert.ok(!html.includes('<script>alert(1)'), 'url injection escaped')
  assert.ok(html.includes('viewBox="0 0 132 132"'), 'score ring present')
})

test('formatReportHtml renders before/after and competitors when provided', () => {
  const before = mkReport('https://x.test', 38, [{ code: 'NO_MAIN', severity: 'error' }])
  const after = mkReport('https://x.test', 86, [])
  const cmp = buildComparison([{ report: before, you: true }, { report: mkReport('https://a.com', 80), label: 'a.com' }])
  const html = formatReportHtml(after, {
    locale: 'en', date: '2026-06-01',
    beforeAfter: diffReports(before, after),
    comparison: cmp,
    changelog: buildChangelog(before, after),
    badgeUrl: 'https://aireado.com/r/abc',
  })
  assert.ok(html.includes('Proof'), 'before/after block')
  assert.ok(html.includes('competitors') || html.includes('You vs'), 'competitor block')
  assert.ok(html.includes('aireado.com/r/abc'), 'badge embed')
})

test('sanitizeHex rejects bad accent (no CSS injection)', () => {
  const r = mkReport('https://x.test', 70)
  const html = formatReportHtml(r, { accent: 'red;}body{display:none', locale: 'en' })
  assert.ok(!html.includes('display:none'), 'malicious accent rejected, falls back to default')
})
