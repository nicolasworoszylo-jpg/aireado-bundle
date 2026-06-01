import { describe, it, expect } from 'vitest'
import { auditHtml, formatAuditReport } from '../src/clean/audit'

const GOOD = `<!doctype html>
<html lang="en">
<head>
  <title>Good Page</title>
  <meta name="description" content="A well-structured page.">
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"x"}</script>
</head>
<body>
  <header><nav>menu</nav></header>
  <main><h1>Title</h1><article>Some real content here.</article></main>
  <footer>footer</footer>
</body>
</html>`

const BAD = `<html><body><div>hi</div></body></html>`

describe('auditHtml', () => {
  it('scores a well-structured page 100', () => {
    const r = auditHtml(GOOD, 'https://example.com')
    expect(r.score).toBe(100)
    expect(r.passed).toContain('<main> present')
    expect(r.passed).toContain('Single <h1> present')
  })

  it('applies the -15 error / -5 warning formula to a bad page', () => {
    const r = auditHtml(BAD, 'https://example.com')
    // errors: NO_MAIN, NO_H1, NO_JSON_LD (3 * 15 = 45)
    // warnings: NO_NAV, NO_HEADER, NO_META_DESCRIPTION (3 * 5 = 15)
    expect(r.score).toBe(40)
    const codes = r.issues.map(i => i.code)
    expect(codes).toEqual(expect.arrayContaining(['NO_MAIN', 'NO_H1', 'NO_JSON_LD']))
  })

  it('never returns a negative score', () => {
    const r = auditHtml('<html></html>', 'https://example.com')
    expect(r.score).toBeGreaterThanOrEqual(0)
    expect(r.score).toBeLessThanOrEqual(100)
  })

  it('flags clickable div buttons', () => {
    const html = `<html><body><main><h1>x</h1><div class="btn" onclick="go()">Click</div></main></body></html>`
    const r = auditHtml(html, 'https://example.com')
    expect(r.issues.find(i => i.code === 'DIV_BUTTONS')?.count).toBe(1)
  })

  it('does not crash on a malformed id attribute (no CSS selector injection)', () => {
    const html = `<html><body><main><h1>x</h1><input id='a"]:bad,,' name="q"></main></body></html>`
    expect(() => auditHtml(html, 'https://example.com')).not.toThrow()
  })
})

describe('formatAuditReport', () => {
  it('renders a readable report with the score', () => {
    const report = formatAuditReport(auditHtml(BAD, 'https://example.com'))
    expect(report).toContain('Score: 40/100')
    expect(report).toContain('Errors')
  })
})
