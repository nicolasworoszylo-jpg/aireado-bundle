#!/usr/bin/env node
/**
 * aiweb - Aireado unified orchestrator.
 *
 * One command spans both engines:
 *   - ai-layer (library) for the deterministic structural audit + AI-file checks
 *   - LLM-Lens (CLI, optional --deep) for the empirical comprehension score
 *
 * Produces one "AI Readiness Report" and bridges straight to the fix.
 *
 *   aiweb report <url> [--deep] [--vs=a,b] [--json|--md|--html]   measure (+ competitors, + client-ready report)
 *   aiweb prove --before f.json --after f.json [--html]           before/after proof of outcome
 *   aiweb badge <url> [--out f.svg]                               embeddable score badge
 *   aiweb fix <args...>                                           fix (passthrough to: ai-layer install)
 *   aiweb help
 *
 * Branding (Agency tier): --brand="Studio X" --logo=URL --accent=#0b5
 * The structural audit runs on pure Node (zero Python). --deep adds the local
 * LLM comprehension score via LLM-Lens when available.
 */
import { spawn } from 'node:child_process'
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import {
  buildReport, formatReportMd, formatReportHtml,
  buildComparison, diffReports, buildChangelog, badgeSvg,
} from './lib/report.mjs'

const today = () => new Date().toISOString().slice(0, 10)

const args = process.argv.slice(2)
const cmd = args[0]
const has = (f) => args.includes(`--${f}`)
// Supports both --name=value and --name value (next token, unless it's another flag).
const flag = (n) => {
  const eq = args.find(x => x.startsWith(`--${n}=`))
  if (eq) return eq.split('=').slice(1).join('=')
  const i = args.indexOf(`--${n}`)
  if (i >= 0 && i + 1 < args.length && !args[i + 1].startsWith('--')) return args[i + 1]
  return null
}

const C = { dim: '\x1b[2m', b: '\x1b[1m', g: '\x1b[32m', y: '\x1b[33m', r: '\x1b[31m', c: '\x1b[36m', x: '\x1b[0m' }
const paint = (s, c) => (process.stdout.isTTY ? c + s + C.x : s)

async function loadAILayer() {
  const candidates = [
    process.env.AILAYER_DIST,
    new URL('../../ai-layer/dist/index.js', import.meta.url).href,
  ].filter(Boolean)
  for (const c of candidates) {
    try { return await import(c) } catch { /* next */ }
  }
  try { return await import('ai-layer') } catch { /* next */ }
  throw new Error('ai-layer not found. Build ~/Projekty/ai-layer (npm run build) or set AILAYER_DIST.')
}

async function fetchHtml(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'ai-web-stack/0.1 (+aiweb)' } })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return await res.text()
}

async function checkFiles(origin) {
  const map = { llmsTxt: '/llms.txt', agentCard: '/.well-known/agent-card.json', robots: '/robots.txt' }
  const out = {}
  await Promise.all(Object.entries(map).map(async ([k, path]) => {
    try { const r = await fetch(origin + path, { headers: { 'User-Agent': 'aiweb' } }); out[k] = r.ok } catch { out[k] = false }
  }))
  return out
}

function runLens(url, timeoutMs = 240000) {
  return new Promise((resolve) => {
    let out = ''
    let proc
    try { proc = spawn('llm-lens', [url], { shell: false }) } catch { return resolve(null) }
    const t = setTimeout(() => { try { proc.kill('SIGKILL') } catch {} resolve(null) }, timeoutMs)
    proc.stdout?.on('data', d => (out += d))
    proc.stderr?.on('data', d => (out += d))
    proc.on('error', () => { clearTimeout(t); resolve(null) })
    proc.on('close', () => {
      clearTimeout(t)
      const num = (re) => { const m = out.match(re); return m ? Number(m[1]) : null }
      const overall = num(/overall[^0-9]*(\d{1,3})\s*\/\s*100/i)
      if (overall == null) return resolve(null)
      resolve({
        overall,
        visibility: num(/visibility[^0-9]*(\d{1,3})/i),
        comprehension: num(/comprehension[^0-9]*(\d{1,3})/i),
        citation: num(/citation[^0-9]*(\d{1,3})/i),
      })
    })
  })
}

// Measure one URL into a report object. Structural audit is pure Node (no Python);
// comprehension is added only when deep=true and LLM-Lens answers.
async function measureUrl(AL, url, { deep = false } = {}) {
  const html = await fetchHtml(url)
  const audit = AL.auditHtml(html, url)
  const files = await checkFiles(new URL(url).origin)
  let lens = null
  if (deep) {
    process.stderr.write(paint(`Running LLM-Lens on ${url} (this can take a minute)...\n`, C.dim))
    lens = await runLens(url)
    if (!lens) process.stderr.write(paint('LLM-Lens unavailable or busy - structural only.\n', C.y))
  }
  return buildReport({ url, audit, lens, files })
}

function brandingOpts() {
  return {
    brand: flag('brand') || 'Aireado',
    logo: flag('logo') || null,
    accent: flag('accent') || null,
    locale: flag('locale') || 'en',
    date: today(),
  }
}

async function cmdReport() {
  const url = (args[1] && !args[1].startsWith('--')) ? args[1] : flag('url')
  if (!url) { console.error('Usage: aiweb report <url> [--deep] [--vs=a,b] [--json|--md|--html]'); process.exit(1) }

  const AL = await loadAILayer()
  const report = await measureUrl(AL, url, { deep: has('deep') })

  // competitor batch (only an unlimited/local tool can afford this for free)
  let comparison = null
  const vs = flag('vs')
  if (vs) {
    const rivals = vs.split(',').map(s => s.trim()).filter(Boolean)
    const entries = [{ report, you: true }]
    for (const rv of rivals) {
      const rurl = /^https?:\/\//.test(rv) ? rv : `https://${rv}`
      try { entries.push({ report: await measureUrl(AL, rurl, { deep: false }) }) }
      catch (e) { process.stderr.write(paint(`Skipped ${rurl}: ${e.message}\n`, C.y)) }
    }
    comparison = buildComparison(entries)
  }

  if (has('json')) { console.log(JSON.stringify({ ...report, comparison }, null, 2)); return }

  if (has('html')) {
    mkdirSync('reports', { recursive: true })
    const f = flag('out') || `reports/${new URL(url).hostname}.html`
    const badgeUrl = flag('badge-url') || null
    writeFileSync(f, formatReportHtml(report, { ...brandingOpts(), comparison, badgeUrl }))
    process.stderr.write(paint(`Client-ready report saved: ${f}\n`, C.g))
    console.log(f)
    return
  }

  const md = formatReportMd(report)
  const colored = md
    .replace(/(\d{1,3})\/100 \(READY\)/g, (m) => paint(m, C.g))
    .replace(/(\d{1,3})\/100 \(NEEDS WORK\)/g, (m) => paint(m, C.y))
    .replace(/(\d{1,3})\/100 \((WEAK|NOT READY)\)/g, (m) => paint(m, C.r))
  console.log('\n' + colored + '\n')
  if (comparison) {
    console.log(paint('Competitors:', C.c))
    comparison.rows.forEach(r => console.log(`  #${r.rank} ${r.you ? paint(r.label + ' (you)', C.b) : r.label}  ${r.score}/100`))
    console.log('')
  }

  if (has('md')) {
    mkdirSync('reports', { recursive: true })
    const f = `reports/${new URL(url).hostname}.md`
    writeFileSync(f, md)
    process.stderr.write(paint(`Saved ${f}\n`, C.dim))
  }
}

// prove: turn a before/after pair of report JSONs into a proof-of-outcome report.
function cmdProve() {
  const beforeF = flag('before'), afterF = flag('after')
  if (!beforeF || !afterF) {
    console.error('Usage: aiweb prove --before before.json --after after.json [--html] [--out f]')
    console.error('Tip: produce each with  aiweb report <url> --json > before.json')
    process.exit(1)
  }
  const before = JSON.parse(readFileSync(beforeF, 'utf8'))
  const after = JSON.parse(readFileSync(afterF, 'utf8'))
  const ba = diffReports(before, after)
  const changelog = buildChangelog(before, after)

  if (has('html')) {
    mkdirSync('reports', { recursive: true })
    const f = flag('out') || `reports/${new URL(after.url).hostname}-proof.html`
    writeFileSync(f, formatReportHtml(after, { ...brandingOpts(), beforeAfter: ba, changelog }))
    process.stderr.write(paint(`Proof report saved: ${f}\n`, C.g))
    console.log(f)
    return
  }
  console.log('')
  console.log(paint(`  ${ba.before}  ->  ${ba.after}   (${ba.delta >= 0 ? '+' : ''}${ba.delta} points)`, ba.improved ? C.g : C.y))
  console.log('')
  if (changelog.length) {
    console.log(paint('What changed:', C.c))
    changelog.forEach(c => console.log('  - ' + c))
    console.log('')
  }
}

async function cmdBadge() {
  const url = (args[1] && !args[1].startsWith('--')) ? args[1] : flag('url')
  if (!url) { console.error('Usage: aiweb badge <url> [--out badge.svg]'); process.exit(1) }
  const AL = await loadAILayer()
  const report = await measureUrl(AL, url, { deep: has('deep') })
  const svg = badgeSvg(report.overall)
  const f = flag('out') || `reports/${new URL(url).hostname}-badge.svg`
  mkdirSync('reports', { recursive: true })
  writeFileSync(f, svg)
  process.stderr.write(paint(`Badge saved: ${f} (score ${report.overall})\n`, C.g))
  console.log(f)
}

function cmdFix() {
  const rest = args.slice(1)
  const p = spawn('npx', ['ai-layer', 'install', ...rest], { stdio: 'inherit', shell: false })
  p.on('error', () => { console.error('Could not run ai-layer. Install it: npm i -g ai-layer'); process.exit(1) })
  p.on('close', (c) => process.exit(c ?? 0))
}

function help() {
  console.log(`
${paint('aiweb', C.b)} - Aireado: measure how AI reads your site, then fix it.

${paint('COMMANDS', C.c)}
  report <url> [--deep] [--vs=a,b] [--json|--md|--html]
        AI Readiness Report. Structural audit runs on pure Node (no Python);
        --deep adds the local LLM comprehension score. --vs adds competitors.
        --html writes a client-ready, white-label report.
  prove --before f.json --after f.json [--html]
        Before/after proof of outcome with a plain-language changelog.
  badge <url> [--out f.svg]               Embeddable score badge (share / viral loop).
  fix <args...>                           run ai-layer install (e.g. fix --url=... --title="...")
  help                                    this help

${paint('BRANDING (Agency)', C.c)}
  --brand="Studio X"  --logo=https://...  --accent=#0b5  --locale=pl|en|de

${paint('EXAMPLES', C.c)}
  aiweb report https://your-site.com
  aiweb report https://your-site.com --vs=rival-a.com,rival-b.com --html --brand="My Studio"
  aiweb report https://your-site.com --deep --json > before.json
  aiweb prove --before before.json --after after.json --html --locale=pl
  aiweb badge https://your-site.com

Two tools, one loop: measure -> fix -> prove.
`)
}

switch (cmd) {
  case 'report':
  case 'scan': await cmdReport(); break
  case 'prove': cmdProve(); break
  case 'badge': await cmdBadge(); break
  case 'fix': cmdFix(); break
  default: help()
}
