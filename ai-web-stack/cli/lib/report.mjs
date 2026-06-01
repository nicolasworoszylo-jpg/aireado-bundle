/**
 * Aireado - unified report core (pure, no IO, fully testable).
 *
 * Merges two signals into one "AI Readiness" report:
 *  - structural readiness from ai-layer's auditHtml (deterministic, always on)
 *  - empirical comprehension from LLM-Lens (optional, local LLM, --deep)
 *
 * Kept IO-free so it can be unit-tested without network or Ollama.
 */

export function bandFor(score) {
  if (score >= 80) return 'green'
  if (score >= 60) return 'yellow'
  if (score >= 35) return 'orange'
  return 'red'
}

// audit issue code -> { priority, fix }. Lower priority number = more urgent.
const FIX_MAP = {
  NO_MAIN: { priority: 1, fix: 'Wrap the primary content in a <main> element so AI can find it.' },
  NO_H1: { priority: 1, fix: 'Add a single <h1> stating the page topic.' },
  DIV_BUTTONS: { priority: 1, fix: 'Replace clickable <div>/<span> with <button> or <a> so agents can operate them.' },
  NO_JSON_LD: { priority: 2, fix: 'Add Schema.org JSON-LD (ai-layer injects WebSite/Organization/FAQ automatically).' },
  MULTIPLE_H1: { priority: 2, fix: 'Keep one <h1> per page; demote the rest to <h2>.' },
  UNLABELED_INPUTS: { priority: 3, fix: 'Label every input (<label for> or aria-label).' },
  IMAGES_NO_ALT: { priority: 3, fix: 'Add alt text to images so AI understands visual content.' },
  NO_META_DESCRIPTION: { priority: 3, fix: 'Add a meta description; AI uses it for summaries.' },
  NO_NAV: { priority: 4, fix: 'Add a <nav> element for navigation.' },
  NO_HEADER: { priority: 4, fix: 'Add a <header> element.' },
  // crawlability + GEO citation-worthiness (Princeton KDD 2024 levers)
  SPA_RISK: { priority: 1, fix: 'Likely a client-rendered SPA - AI crawlers do not run JavaScript and may see almost nothing. Add SSR or prerendering.' },
  NO_EXTERNAL_CITATIONS: { priority: 3, fix: 'Cite authoritative external sources - raises AI citation rate (Princeton KDD 2024: up to +115%).' },
  NO_STATISTICS: { priority: 3, fix: 'Add concrete statistics/numbers - raises AI citation likelihood (+41%).' },
  NO_QUOTES: { priority: 3, fix: 'Add quotations from sources - raises AI citation likelihood (+28%).' },
}

const SEVERITY_RANK = { error: 0, warning: 1, info: 2 }

/**
 * Build a prioritized recommendation list from an audit and optional file checks.
 * @param {{issues:Array<{code:string,severity:string,message:string,count?:number}>}} audit
 * @param {{llmsTxt?:boolean, agentCard?:boolean, robots?:boolean}} [files]
 */
export function recommend(audit, files) {
  const recs = []
  for (const issue of audit.issues ?? []) {
    // skip purely-informational checks, but keep advisory codes we have a fix for (SPA/GEO levers)
    if (issue.severity === 'info' && !FIX_MAP[issue.code]) continue
    const m = FIX_MAP[issue.code]
    if (m) recs.push({ code: issue.code, severity: issue.severity, priority: m.priority, fix: m.fix, count: issue.count })
  }
  if (files) {
    if (files.llmsTxt === false) recs.push({ code: 'NO_LLMS_TXT', severity: 'warning', priority: 2, fix: 'Publish /llms.txt (run: npx ai-layer generate).' })
    if (files.agentCard === false) recs.push({ code: 'NO_AGENT_CARD', severity: 'warning', priority: 3, fix: 'Publish /.well-known/agent-card.json (run: npx ai-layer generate).' })
    if (files.robots === false) recs.push({ code: 'NO_ROBOTS', severity: 'warning', priority: 4, fix: 'Add robots.txt with AI crawler directives.' })
  }
  return recs.sort((a, b) =>
    a.priority - b.priority ||
    SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
    a.code.localeCompare(b.code)
  )
}

/**
 * Merge structural + (optional) comprehension into one report object.
 * @param {{url:string, audit:object, lens?:{overall:number,visibility?:number,comprehension?:number,citation?:number}|null, files?:object|null}} input
 */
export function buildReport({ url, audit, lens = null, files = null }) {
  const structural = audit.score
  const hasLens = !!lens && typeof lens.overall === 'number'
  const overall = hasLens ? lens.overall : structural
  return {
    url,
    overall,
    band: bandFor(overall),
    basis: hasLens ? 'empirical (LLM-Lens comprehension)' : 'structural (ai-layer audit)',
    structural: {
      score: structural,
      band: bandFor(structural),
      passed: audit.passed ?? [],
      issues: audit.issues ?? [],
    },
    comprehension: hasLens ? { available: true, ...lens } : { available: false },
    recommendations: recommend(audit, files),
    files: files ?? null,
    fixCommand: `npx ai-layer install --url=${url} --title="<your site>" --sitemap=${safeOrigin(url)}/sitemap.xml`,
  }
}

function safeOrigin(url) {
  try { return new URL(url).origin } catch { return url }
}

const BAND_LABEL = { green: 'READY', yellow: 'NEEDS WORK', orange: 'WEAK', red: 'NOT READY' }

export function formatReportMd(r) {
  const lines = []
  lines.push(`# AI Readiness Report`)
  lines.push(`URL: ${r.url}`)
  lines.push('')
  lines.push(`Overall: ${r.overall}/100 (${BAND_LABEL[r.band]}) - basis: ${r.basis}`)
  lines.push(`Structural (ai-layer): ${r.structural.score}/100`)
  if (r.comprehension.available) {
    const c = r.comprehension
    lines.push(`Comprehension (LLM-Lens): ${c.overall}/100` +
      (c.visibility != null ? ` | visibility ${c.visibility}` : '') +
      (c.comprehension != null ? ` | understanding ${c.comprehension}` : '') +
      (c.citation != null ? ` | citation ${c.citation}` : ''))
  } else {
    lines.push(`Comprehension (LLM-Lens): not run (use --deep for an empirical AI comprehension score)`)
  }
  lines.push('')
  if (r.recommendations.length) {
    lines.push(`## Fix next (${r.recommendations.length})`)
    r.recommendations.forEach((rec, i) => lines.push(`${i + 1}. [${rec.severity}] ${rec.fix}`))
    lines.push('')
    lines.push(`One-command fix: ${r.fixCommand}`)
  } else {
    lines.push(`No structural issues found. This page is AI-ready.`)
  }
  return lines.join('\n')
}

/* ============================================================================
 * Before -> after (proof of outcome). Pure, no IO.
 * Compares two report objects (same URL, measured before and after a fix).
 * ==========================================================================*/

/**
 * @param {object} before  report from buildReport()
 * @param {object} after   report from buildReport()
 * @returns {{before:number, after:number, delta:number, bandBefore:string, bandAfter:string, fixed:Array, improved:boolean}}
 */
export function diffReports(before, after) {
  const b = before?.overall ?? 0
  const a = after?.overall ?? 0
  const beforeCodes = new Set((before?.recommendations ?? []).map(r => r.code))
  const afterCodes = new Set((after?.recommendations ?? []).map(r => r.code))
  const fixed = (before?.recommendations ?? []).filter(r => !afterCodes.has(r.code))
  const introduced = (after?.recommendations ?? []).filter(r => !beforeCodes.has(r.code))
  return {
    before: b,
    after: a,
    delta: a - b,
    bandBefore: bandFor(b),
    bandAfter: bandFor(a),
    fixed,
    introduced,
    improved: a > b,
  }
}

/**
 * Plain-language changelog an agency can forward to a client's developer.
 * @returns {string[]} human sentences ("We added a single <h1>...").
 */
export function buildChangelog(before, after) {
  const d = diffReports(before, after)
  const out = []
  for (const rec of d.fixed) out.push(rec.fix)
  return out
}

/* ============================================================================
 * Competitor comparison (only an unlimited/local tool can run this freely).
 * ==========================================================================*/

/**
 * Rank a set of reports (yours + competitors') by overall score.
 * @param {Array<{report:object,label?:string,you?:boolean}>} entries
 */
export function buildComparison(entries) {
  const rows = entries
    .filter(e => e && e.report)
    .map(e => ({
      label: e.label ?? hostOf(e.report.url),
      url: e.report.url,
      score: e.report.overall,
      band: e.report.band,
      you: !!e.you,
    }))
    .sort((a, b) => b.score - a.score)
  rows.forEach((r, i) => { r.rank = i + 1 })
  const you = rows.find(r => r.you)
  const leader = rows[0]
  return {
    rows,
    total: rows.length,
    yourRank: you ? you.rank : null,
    leaderScore: leader ? leader.score : null,
    gapToLeader: you && leader ? leader.score - you.score : null,
  }
}

function hostOf(url) { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url } }

/* ============================================================================
 * Embeddable SVG badge (shareable proof + viral loop).
 * ==========================================================================*/

const BAND_HEX = { green: '#16a34a', yellow: '#ca8a04', orange: '#ea580c', red: '#dc2626' }

/** A self-contained shields-style SVG badge. score 0-100. */
export function badgeSvg(score, label = 'AI Readiness') {
  const s = Math.max(0, Math.min(100, Math.round(score)))
  const color = BAND_HEX[bandFor(s)]
  const lw = 8 + label.length * 6.2
  const vw = 30
  const w = lw + vw
  const val = `${s}`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="${escAttr(label)}: ${val}/100">
  <title>${escAttr(label)}: ${val}/100</title>
  <linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>
  <clipPath id="r"><rect width="${w}" height="20" rx="3" fill="#fff"/></clipPath>
  <g clip-path="url(#r)">
    <rect width="${lw}" height="20" fill="#333"/>
    <rect x="${lw}" width="${vw}" height="20" fill="${color}"/>
    <rect width="${w}" height="20" fill="url(#s)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
    <text x="${lw / 2}" y="14">${escXml(label)}</text>
    <text x="${lw + vw / 2}" y="14" font-weight="bold">${val}</text>
  </g>
</svg>`
}

/* ============================================================================
 * White-label, client-ready HTML report. Self-contained (inline CSS),
 * print-to-PDF friendly. The deliverable an agency hands to a client.
 * ==========================================================================*/

const BAND_VERDICT = {
  green: 'AI assistants can read, understand and cite this page.',
  yellow: 'AI assistants partly read this page. A few fixes unlock the rest.',
  orange: 'AI assistants struggle with this page. Important content is invisible to them.',
  red: 'AI assistants see almost nothing here. The page is effectively absent from AI answers.',
}

/**
 * @param {object} r       report from buildReport()
 * @param {object} [opts]
 * @param {string} [opts.brand]      brand/agency name (default "Aireado")
 * @param {string} [opts.logo]       logo URL or data URI
 * @param {string} [opts.accent]     accent hex (default indigo)
 * @param {string} [opts.date]       ISO date string (injected; keeps fn pure)
 * @param {object} [opts.beforeAfter] result of diffReports() to show proof
 * @param {object} [opts.comparison]  result of buildComparison() to show competitors
 * @param {string[]} [opts.changelog] plain-language "what we changed"
 * @param {string} [opts.badgeUrl]   public report URL for the shareable badge
 * @param {string} [opts.locale]     'en' | 'pl' | 'de'
 */
export function formatReportHtml(r, opts = {}) {
  const brand = opts.brand || 'Aireado'
  const accent = sanitizeHex(opts.accent) || '#4f46e5'
  const date = opts.date || ''
  const t = I18N[opts.locale] || I18N.en
  const band = r.band
  const ring = scoreRing(r.overall, BAND_HEX[band])
  const logo = opts.logo
    ? `<img class="logo" src="${escAttr(opts.logo)}" alt="${escAttr(brand)}">`
    : `<span class="logo-text">${escXml(brand)}</span>`

  const sub = []
  if (r.comprehension.available) {
    const c = r.comprehension
    if (c.visibility != null) sub.push(metric(t.visibility, c.visibility))
    if (c.comprehension != null) sub.push(metric(t.understanding, c.comprehension))
    if (c.citation != null) sub.push(metric(t.citation, c.citation))
  }
  sub.push(metric(t.structure, r.structural.score))

  const proof = opts.beforeAfter ? beforeAfterBlock(opts.beforeAfter, t) : ''
  const competitors = opts.comparison ? competitorBlock(opts.comparison, t) : ''
  const recs = r.recommendations.length ? recsBlock(r.recommendations, t) : cleanBlock(t)
  const changes = (opts.changelog && opts.changelog.length) ? changelogBlock(opts.changelog, t) : ''
  const badge = opts.badgeUrl ? badgeEmbedBlock(opts.badgeUrl, r.overall, t) : ''

  return `<!doctype html>
<html lang="${escAttr(opts.locale || 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escXml(t.title)} - ${escXml(hostOf(r.url))}</title>
<style>
:root{--accent:${accent};--band:${BAND_HEX[band]};--ink:#0f172a;--muted:#64748b;--line:#e2e8f0;--bg:#f8fafc;--card:#fff}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Inter,sans-serif;-webkit-font-smoothing:antialiased}
.wrap{max-width:820px;margin:0 auto;padding:40px 24px 80px}
header.bar{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:32px}
.logo{height:34px;width:auto}.logo-text{font-weight:700;font-size:20px;letter-spacing:-.02em;color:var(--accent)}
.meta{color:var(--muted);font-size:13px;text-align:right}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:28px;margin:18px 0;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.hero{display:flex;align-items:center;gap:28px}
.hero .ring{flex:0 0 132px}
.hero h1{margin:0 0 6px;font-size:22px;letter-spacing:-.02em}
.hero .url{color:var(--muted);font-size:14px;word-break:break-all;margin:0 0 10px}
.verdict{font-size:17px;margin:0;font-weight:500}
.tag{display:inline-block;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;padding:3px 10px;border-radius:999px;color:#fff;background:var(--band)}
.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:14px;margin-top:22px}
.metric{border:1px solid var(--line);border-radius:12px;padding:14px}
.metric .n{font-size:26px;font-weight:700;line-height:1}.metric .l{color:var(--muted);font-size:12px;margin-top:6px;text-transform:uppercase;letter-spacing:.03em}
h2{font-size:15px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 16px}
.proof{display:flex;align-items:center;gap:18px;flex-wrap:wrap}
.proof .b,.proof .a{text-align:center;flex:1;min-width:90px}
.proof .num{font-size:40px;font-weight:800;line-height:1}
.proof .arrow{font-size:28px;color:var(--muted)}
.proof .delta{font-weight:800;font-size:20px;color:#16a34a}
.cmp{width:100%;border-collapse:collapse;font-size:14px}
.cmp th,.cmp td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line)}
.cmp th{color:var(--muted);font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.04em}
.cmp tr.you{background:color-mix(in srgb,var(--accent) 8%,#fff);font-weight:600}
.cmp .pill{display:inline-block;min-width:34px;text-align:center;color:#fff;border-radius:6px;padding:2px 8px;font-weight:700}
.rec{display:flex;gap:12px;padding:12px 0;border-bottom:1px solid var(--line)}
.rec:last-child{border-bottom:0}
.rec .p{flex:0 0 auto;width:22px;height:22px;border-radius:6px;background:var(--accent);color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;margin-top:2px}
.rec .sev{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
.chg li{margin:6px 0}
.embed{background:#0f172a;color:#e2e8f0;border-radius:10px;padding:14px;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;overflow:auto;white-space:pre-wrap;word-break:break-all}
.clean{font-size:18px;font-weight:600;color:#16a34a}
footer{color:var(--muted);font-size:12.5px;margin-top:30px;border-top:1px solid var(--line);padding-top:18px}
footer a{color:var(--accent)}
@media print{body{background:#fff}.card{box-shadow:none;break-inside:avoid}.wrap{padding:0}}
@media(max-width:560px){.hero{flex-direction:column;text-align:center}.meta{text-align:center}}
</style>
</head>
<body>
<div class="wrap">
  <header class="bar">
    <div>${logo}</div>
    <div class="meta">${escXml(t.title)}${date ? `<br>${escXml(date)}` : ''}</div>
  </header>

  <section class="card hero">
    <div class="ring">${ring}</div>
    <div>
      <h1>${escXml(t.title)}</h1>
      <p class="url">${escXml(r.url)}</p>
      <p class="verdict"><span class="tag">${escXml(t.bands[band])}</span> ${escXml(BAND_VERDICT[band])}</p>
    </div>
  </section>

  <section class="card">
    <h2>${escXml(t.breakdown)}</h2>
    <div class="metrics">${sub.join('')}</div>
    <p style="color:var(--muted);font-size:13px;margin:16px 0 0">${escXml(r.comprehension.available ? t.basisEmpirical : t.basisStructural)}</p>
  </section>

  ${proof}
  ${competitors}

  <section class="card">
    <h2>${r.recommendations.length ? t.fixNext : t.allClear}</h2>
    ${recs}
  </section>

  ${changes}
  ${badge}

  <footer>
    ${escXml(t.method)}<br>
    ${escXml(t.guarantee)}<br>
    ${escXml(t.poweredPre)} <a href="https://aireado.com">Aireado</a> ${escXml(t.poweredPost)}
  </footer>
</div>
</body>
</html>`
}

function metric(label, n) {
  return `<div class="metric"><div class="n">${Number(n)}</div><div class="l">${escXml(label)}</div></div>`
}

function beforeAfterBlock(ba, t) {
  return `<section class="card">
    <h2>${escXml(t.proof)}</h2>
    <div class="proof">
      <div class="b"><div class="num" style="color:${BAND_HEX[ba.bandBefore]}">${ba.before}</div><div class="l" style="color:var(--muted);font-size:12px">${escXml(t.before)}</div></div>
      <div class="arrow">&rarr;</div>
      <div class="a"><div class="num" style="color:${BAND_HEX[ba.bandAfter]}">${ba.after}</div><div class="l" style="color:var(--muted);font-size:12px">${escXml(t.after)}</div></div>
      <div class="delta">${ba.delta >= 0 ? '+' : ''}${ba.delta} ${escXml(t.points)}</div>
    </div>
    ${ba.fixed.length ? `<ul class="chg" style="margin-top:18px">${ba.fixed.slice(0, 8).map(f => `<li>${escXml(f.fix)}</li>`).join('')}</ul>` : ''}
  </section>`
}

function competitorBlock(cmp, t) {
  const rows = cmp.rows.map(row => `<tr class="${row.you ? 'you' : ''}">
    <td>#${row.rank}</td>
    <td>${escXml(row.label)}${row.you ? ` <span style="color:var(--accent)">(${escXml(t.you)})</span>` : ''}</td>
    <td><span class="pill" style="background:${BAND_HEX[row.band]}">${row.score}</span></td>
  </tr>`).join('')
  const headline = cmp.yourRank
    ? t.cmpRank.replace('{r}', cmp.yourRank).replace('{n}', cmp.total) +
      (cmp.gapToLeader > 0 ? ' ' + t.cmpGap.replace('{g}', cmp.gapToLeader) : '')
    : ''
  return `<section class="card">
    <h2>${escXml(t.competitors)}</h2>
    ${headline ? `<p style="margin:0 0 14px;font-weight:500">${escXml(headline)}</p>` : ''}
    <table class="cmp"><thead><tr><th>#</th><th>${escXml(t.site)}</th><th>${escXml(t.score)}</th></tr></thead><tbody>${rows}</tbody></table>
  </section>`
}

function recsBlock(recs, t) {
  return recs.map(rec => `<div class="rec">
    <div class="p">${rec.priority}</div>
    <div><div class="sev">${escXml(rec.severity)}${rec.count ? ` &middot; ${rec.count}x` : ''}</div>${escXml(rec.fix)}</div>
  </div>`).join('')
}

function cleanBlock(t) {
  return `<p class="clean">${escXml(t.cleanMsg)}</p>`
}

function changelogBlock(items, t) {
  return `<section class="card">
    <h2>${escXml(t.whatChanged)}</h2>
    <ul class="chg">${items.map(i => `<li>${escXml(i)}</li>`).join('')}</ul>
  </section>`
}

function badgeEmbedBlock(url, score, t) {
  const safe = escAttr(url)
  const snippet = `<a href="${url}"><img src="${url}.svg" alt="AI Readiness ${Math.round(score)}/100"></a>`
  return `<section class="card">
    <h2>${escXml(t.share)}</h2>
    <p style="margin:0 0 12px;color:var(--muted);font-size:14px">${escXml(t.shareDesc)}</p>
    <div class="embed">${escXml(snippet)}</div>
  </section>`
}

function scoreRing(score, color) {
  const s = Math.max(0, Math.min(100, Math.round(score)))
  const R = 56, C = 2 * Math.PI * R
  const off = C * (1 - s / 100)
  return `<svg viewBox="0 0 132 132" width="132" height="132" role="img" aria-label="${s} of 100">
    <circle cx="66" cy="66" r="${R}" fill="none" stroke="#e2e8f0" stroke-width="12"/>
    <circle cx="66" cy="66" r="${R}" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round"
      stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 66 66)"/>
    <text x="66" y="62" text-anchor="middle" font-size="34" font-weight="800" fill="#0f172a">${s}</text>
    <text x="66" y="84" text-anchor="middle" font-size="12" fill="#64748b">/ 100</text>
  </svg>`
}

function sanitizeHex(h) {
  return (typeof h === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(h)) ? h : null
}

function escXml(s) {
  return String(s).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))
}
function escAttr(s) {
  return String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]))
}

/* i18n strings for the report (en / pl / de) */
const I18N = {
  en: {
    title: 'AI Readiness Report', breakdown: 'Breakdown', fixNext: 'Fix these next', allClear: 'All clear',
    proof: 'Proof: before vs after', before: 'before', after: 'after', points: 'points',
    competitors: 'You vs competitors', site: 'Site', score: 'Score', you: 'you',
    cmpRank: 'You rank #{r} of {n}.', cmpGap: 'The leader is {g} points ahead.',
    visibility: 'Visibility', understanding: 'Understanding', citation: 'Citation', structure: 'Structure',
    bands: { green: 'Ready', yellow: 'Needs work', orange: 'Weak', red: 'Not ready' },
    basisEmpirical: 'Score basis: empirical comprehension measured by a local LLM judge (LLM-Lens).',
    basisStructural: 'Score basis: structural audit of the HTML AI crawlers actually receive.',
    whatChanged: 'What we changed', cleanMsg: 'No blocking issues. AI assistants can read this page.',
    share: 'Share your score', shareDesc: 'Embed this badge on your site to show your AI readiness.',
    method: 'Method: we fetch the page as an AI crawler does, measure what it can read, understand and cite, then map each gap to a concrete fix.',
    guarantee: 'Guarantee: if a fix does not raise the score, it does not ship.',
    poweredPre: 'Measured and verified with', poweredPost: '- local, private, no data leaves the machine.',
  },
  pl: {
    title: 'Raport gotowości na AI', breakdown: 'Rozbicie wyniku', fixNext: 'Napraw w pierwszej kolejności', allClear: 'Czysto',
    proof: 'Dowód: przed i po', before: 'przed', after: 'po', points: 'pkt',
    competitors: 'Ty kontra konkurencja', site: 'Strona', score: 'Wynik', you: 'Ty',
    cmpRank: 'Jesteś na #{r} z {n}.', cmpGap: 'Lider prowadzi o {g} pkt.',
    visibility: 'Widoczność', understanding: 'Rozumienie', citation: 'Cytowalność', structure: 'Struktura',
    bands: { green: 'Gotowe', yellow: 'Do poprawy', orange: 'Słabo', red: 'Niegotowe' },
    basisEmpirical: 'Podstawa wyniku: empiryczne rozumienie zmierzone lokalnym sędzią LLM (LLM-Lens).',
    basisStructural: 'Podstawa wyniku: audyt strukturalny HTML, który faktycznie dostaje crawler AI.',
    whatChanged: 'Co zmieniliśmy', cleanMsg: 'Brak blokad. Asystenci AI odczytują tę stronę.',
    share: 'Pochwal się wynikiem', shareDesc: 'Osadź ten badge na stronie, by pokazać gotowość na AI.',
    method: 'Metoda: pobieramy stronę tak jak crawler AI, mierzymy co odczyta, zrozumie i zacytuje, a każdą lukę mapujemy na konkretną poprawkę.',
    guarantee: 'Gwarancja: jeśli poprawka nie podnosi wyniku, nie wchodzi.',
    poweredPre: 'Zmierzone i zweryfikowane przez', poweredPost: '- lokalnie, prywatnie, dane nie opuszczają maszyny.',
  },
  de: {
    title: 'AI-Readiness-Report', breakdown: 'Aufschlüsselung', fixNext: 'Zuerst beheben', allClear: 'Alles klar',
    proof: 'Beweis: vorher vs. nachher', before: 'vorher', after: 'nachher', points: 'Punkte',
    competitors: 'Sie vs. Wettbewerb', site: 'Seite', score: 'Wert', you: 'Sie',
    cmpRank: 'Sie liegen auf #{r} von {n}.', cmpGap: 'Der Spitzenreiter fuehrt mit {g} Punkten.',
    visibility: 'Sichtbarkeit', understanding: 'Verstaendnis', citation: 'Zitierbarkeit', structure: 'Struktur',
    bands: { green: 'Bereit', yellow: 'Nachbessern', orange: 'Schwach', red: 'Nicht bereit' },
    basisEmpirical: 'Basis: empirisches Verstaendnis, gemessen von einem lokalen LLM-Pruefer (LLM-Lens).',
    basisStructural: 'Basis: strukturelles Audit des HTML, das AI-Crawler tatsaechlich erhalten.',
    whatChanged: 'Was wir geaendert haben', cleanMsg: 'Keine Blocker. AI-Assistenten koennen diese Seite lesen.',
    share: 'Teilen Sie Ihren Wert', shareDesc: 'Betten Sie dieses Badge ein, um Ihre AI-Readiness zu zeigen.',
    method: 'Methode: Wir rufen die Seite wie ein AI-Crawler ab, messen, was er lesen, verstehen und zitieren kann, und ordnen jede Luecke einer konkreten Loesung zu.',
    guarantee: 'Garantie: Was den Wert nicht erhoeht, wird nicht ausgeliefert.',
    poweredPre: 'Gemessen und verifiziert mit', poweredPost: '- lokal, privat, keine Daten verlassen das Geraet.',
  },
}
