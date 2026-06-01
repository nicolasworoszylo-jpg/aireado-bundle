import { describe, it, expect } from 'vitest'
import { auditHtml } from '../src/clean/audit.js'

const RICH = `<!doctype html><html lang="en"><head><title>T</title><meta name="description" content="d">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"T"}</script></head>
<body><header><nav>n</nav></header><main><h1>H</h1><article><p>In 2026, 47% of crawls were automated.
<a href="https://example.org/study">Source</a></p><blockquote>"A clear, quotable sentence here."</blockquote></article></main>
<footer>f</footer></body></html>`

const THIN = `<!doctype html><html><head></head><body><main><h1>x</h1><p>short copy</p></main></body></html>`

const SPA = `<!doctype html><html><head></head><body><div id="root"></div><script src="/a.js"></script><script src="/b.js"></script><script>window.x=1</script></body></html>`

describe('GEO citation levers (Princeton) - advisory, no score impact', () => {
  it('a rich page passes all citation checks', () => {
    const r = auditHtml(RICH, 'https://mine.test/')
    const codes = r.issues.map(i => i.code)
    expect(codes).not.toContain('NO_EXTERNAL_CITATIONS')
    expect(codes).not.toContain('NO_STATISTICS')
    expect(codes).not.toContain('NO_QUOTES')
    expect(r.passed.some(p => p.startsWith('Outbound citations'))).toBe(true)
    expect(r.score).toBe(100) // info checks must not lower a clean structural score
  })

  it('a thin page flags the missing levers, all at info severity', () => {
    const r = auditHtml(THIN, 'https://mine.test/')
    for (const c of ['NO_EXTERNAL_CITATIONS', 'NO_STATISTICS', 'NO_QUOTES']) {
      const issue = r.issues.find(i => i.code === c)
      expect(issue, c).toBeDefined()
      expect(issue.severity).toBe('info')
    }
  })

  it('flags SPA crawlability risk on an empty-shell page', () => {
    const r = auditHtml(SPA, 'https://spa.test/')
    expect(r.issues.find(i => i.code === 'SPA_RISK')?.severity).toBe('info')
  })

  it('does not false-positive SPA risk on a content page', () => {
    expect(auditHtml(RICH, 'https://mine.test/').issues.map(i => i.code)).not.toContain('SPA_RISK')
  })
})
